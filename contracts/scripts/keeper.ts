import fs from "fs";
import path from "path";
import { ethers, network } from "hardhat";
import { MicroDAO } from "../typechain-types";

const PROPOSAL_STATUS_APPROVED = 1n;
const DEFAULT_MAX_RETRIES = 3;

export interface KeeperOptions {
  failedAttempts?: Map<number, number>;
  maxRetries?: number;
  log?: (msg: string) => void;
}

/**
 * Scans all proposals and executes any that are Approved and coverable by the treasury.
 * Exported so automated tests can verify keeper behavior directly.
 */
export async function executeApprovedProposals(
  dao: MicroDAO,
  options: KeeperOptions = {}
): Promise<number[]> {
  const failedAttempts = options.failedAttempts ?? new Map<number, number>();
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const log = options.log ?? console.log;

  const executedIds: number[] = [];
  const count = Number(await dao.getProposalCount());
  let treasuryBalance = await dao.getTreasuryBalance();

  for (let id = 0; id < count; id++) {
    if ((failedAttempts.get(id) ?? 0) >= maxRetries) continue;
    if ((await dao.getProposalStatus(id)) !== PROPOSAL_STATUS_APPROVED) continue;

    const proposal = await dao.getProposal(id);
    if (treasuryBalance < proposal.amount) {
      log(
        `[Keeper] Proposal #${id} Approved but treasury (${ethers.formatEther(
          treasuryBalance
        )} ETH) < required (${ethers.formatEther(proposal.amount)} ETH). Skipping.`
      );
      continue;
    }

    try {
      log(`[Keeper] Executing approved proposal #${id}...`);
      const receipt = await (await dao.executeProposal(id)).wait();
      treasuryBalance -= proposal.amount;
      failedAttempts.delete(id);
      executedIds.push(id);
      log(
        `[Keeper] Executed proposal #${id} (${ethers.formatEther(
          proposal.amount
        )} ETH -> ${proposal.recipient}) tx=${receipt?.hash}`
      );
    } catch (err) {
      const attempts = (failedAttempts.get(id) ?? 0) + 1;
      failedAttempts.set(id, attempts);
      log(
        `[Keeper] Failed to execute proposal #${id} (attempt ${attempts}/${maxRetries}): ${
          (err as Error).message
        }`
      );
    }
  }

  return executedIds;
}

async function main() {
  const deploymentsPath = path.resolve(__dirname, "..", "exports", "deployments.json");
  const deployment = fs.existsSync(deploymentsPath)
    ? JSON.parse(fs.readFileSync(deploymentsPath, "utf8"))[network.name]
    : undefined;
  if (!deployment?.address) {
    throw new Error(`No deployment found for '${network.name}'. Run deploy first.`);
  }

  const pollIntervalMs = Number(process.env.KEEPER_POLL_INTERVAL_MS?.trim() || "5000");
  if (!Number.isInteger(pollIntervalMs) || pollIntervalMs < 1000) {
    throw new Error(`Invalid KEEPER_POLL_INTERVAL_MS (expected integer >= 1000 ms).`);
  }

  if ((await ethers.provider.getCode(deployment.address)) === "0x") {
    throw new Error(
      `No contract bytecode at ${deployment.address} on '${network.name}'. Redeploy first.`
    );
  }

  const dao = await ethers.getContractAt("MicroDAO", deployment.address);
  const failedAttempts = new Map<number, number>();
  let timer: NodeJS.Timeout | undefined;

  console.log(
    `[Keeper] Watching MicroDAO at ${deployment.address} on ${network.name} (poll=${pollIntervalMs}ms)`
  );

  const pollOnce = async () => {
    try {
      await executeApprovedProposals(dao, { failedAttempts });
    } catch (err) {
      console.error("[Keeper] Poll error:", (err as Error).message);
    }
    timer = setTimeout(pollOnce, pollIntervalMs);
  };

  const shutdown = () => {
    clearTimeout(timer);
    console.log("\n[Keeper] Stopped.");
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await pollOnce();
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
