import fs from "fs";
import path from "path";
import { artifacts, ethers, network, run } from "hardhat";

const EXPORTS_DIR = path.resolve(__dirname, "..", "exports");

async function main() {
  const signers = await ethers.getSigners();
  const deployer = signers[0];
  const isLocal = network.name === "localhost" || network.name === "hardhat";

  // 1. Parse and validate environment inputs upfront
  const envMembers = (process.env.INITIAL_MEMBERS || "")
    .split(",")
    .map((addr) => addr.trim())
    .filter(Boolean);

  if (!isLocal && envMembers.length === 0) {
    throw new Error(`INITIAL_MEMBERS must be set in .env when deploying to '${network.name}'.`);
  }
  const invalidAddr = envMembers.find((addr) => !ethers.isAddress(addr));
  if (invalidAddr) {
    throw new Error(`Invalid member address in INITIAL_MEMBERS: ${invalidAddr}`);
  }

  const members =
    envMembers.length > 0
      ? envMembers
      : signers.slice(0, Math.min(3, signers.length)).map((s) => s.address);

  const votingDuration = Number(process.env.VOTING_DURATION_SECONDS?.trim() || "120");
  if (!Number.isInteger(votingDuration) || votingDuration <= 0) {
    throw new Error(`Invalid VOTING_DURATION_SECONDS (expected positive integer).`);
  }

  const initialTreasuryStr = process.env.INITIAL_TREASURY_ETH?.trim() || (isLocal ? "1.0" : "0");
  const initialTreasuryWei = ethers.parseEther(initialTreasuryStr);
  if (initialTreasuryWei < 0n) {
    throw new Error("INITIAL_TREASURY_ETH cannot be negative.");
  }

  // 2. Deploy contract
  console.log(`Deploying MicroDAO to ${network.name} with deployer ${deployer.address}...`);
  console.log(`Members (${members.length}):`, members);
  console.log(`Voting duration: ${votingDuration}s`);

  const MicroDAO = await ethers.getContractFactory("MicroDAO");
  const dao = await MicroDAO.deploy(members, votingDuration);
  await dao.waitForDeployment();

  const address = await dao.getAddress();
  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  console.log(`MicroDAO deployed at: ${address} (chainId: ${chainId})`);

  // 3. Export ABI & deployment metadata before optional seeding or verification
  fs.mkdirSync(EXPORTS_DIR, { recursive: true });
  const artifact = await artifacts.readArtifact("MicroDAO");
  fs.writeFileSync(
    path.join(EXPORTS_DIR, "MicroDAO.abi.json"),
    JSON.stringify(artifact.abi, null, 2) + "\n"
  );

  const deploymentsPath = path.join(EXPORTS_DIR, "deployments.json");
  const deployments = fs.existsSync(deploymentsPath)
    ? JSON.parse(fs.readFileSync(deploymentsPath, "utf8"))
    : {};

  deployments[network.name] = {
    address,
    chainId,
    deployer: deployer.address,
    members,
    votingDuration,
    deployedAt: new Date().toISOString(),
  };

  fs.writeFileSync(deploymentsPath, JSON.stringify(deployments, null, 2) + "\n");
  console.log(`Exported ABI & deployment metadata to ${EXPORTS_DIR}`);

  // 4. Optional initial treasury deposit when deployer is a registered member
  if (initialTreasuryWei > 0n && (await dao.isMember(deployer.address))) {
    await (await dao.deposit({ value: initialTreasuryWei })).wait();
    console.log(`Seeded treasury with ${initialTreasuryStr} ETH`);
  }

  // 5. Optional Etherscan verification on Sepolia
  if (network.name === "sepolia" && process.env.ETHERSCAN_API_KEY) {
    console.log("Waiting for block confirmations before Etherscan verification...");
    await dao.deploymentTransaction()?.wait(5);
    try {
      await run("verify:verify", {
        address,
        constructorArguments: [members, votingDuration],
      });
      console.log("Contract verified on Sepolia Etherscan.");
    } catch (err) {
      console.warn("Etherscan verification skipped/failed:", (err as Error).message);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
