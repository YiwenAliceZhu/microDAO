# MicroDAO Backend — Testing & Demo Verification Guide

## 1. Automated Tests & Coverage

Run inside `contracts/`:

```bash
npm run compile
npm test
npm run coverage
```

**What to look for:**
- All **14 tests passing** (`contracts/test/MicroDAO.test.ts`), covering all 8 required specification cases, timing/input validation, reentrancy protection, and keeper automation.
- `MicroDAO.sol` at **100% statement, function, and line coverage**.

---

## 2. Live Local Blockchain + Keeper End-to-End

Open three terminals inside `contracts/`:

```bash
# Terminal 1: start local Ethereum node (prints 20 pre-funded accounts & private keys)
npm run node

# Terminal 2: deploy with a short 20s voting window for fast manual testing
VOTING_DURATION_SECONDS=20 npm run deploy:local

# Terminal 3: run the auto-executor keeper
npm run keeper:local
```

**Expected deploy output:**
- Prints the deployed `MicroDAO` address (`chainId: 31337`).
- Writes `contracts/exports/MicroDAO.abi.json` and `contracts/exports/deployments.json`.
- Seeds `1.0 ETH` into the treasury on localhost.

### Quick Live Smoke Test (Hardhat Console, before Frontend is connected)

In a 4th terminal inside `contracts/`:

```bash
npx hardhat console --network localhost
```

```js
const dep = require("./exports/deployments.json").localhost;
const dao = await ethers.getContractAt("MicroDAO", dep.address);
const [m0, m1, m2, outsider, recipient] = await ethers.getSigners();

await dao.connect(m0).createProposal(recipient.address, ethers.parseEther("0.2"), "Club snacks");
await dao.connect(m0).vote(0, true);
await dao.connect(m1).vote(0, true);
// Wait ~20s -> Terminal 3 (keeper) automatically executes proposal #0
ethers.formatEther(await dao.getTreasuryBalance()); // "0.8"
```

---

## 3. Sepolia Testnet Demo

1. Copy `contracts/.env.example` to `contracts/.env`.
2. Set `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`, `INITIAL_MEMBERS` (comma-separated teammate wallet addresses), and optional `ETHERSCAN_API_KEY`.
3. Leave `INITIAL_TREASURY_ETH=` blank unless the deployer wallet has extra Sepolia ETH to deposit.
4. Run inside `contracts/`:

```bash
npm run deploy:sepolia
npm run keeper:sepolia   # optional auto-executor during live demo
```

---

## 4. Verification Checklist (All 8 Spec Test Cases)

1. **Authorized member creates proposal** → stored with `status = 0 (Active)` and `deadline = now + votingDuration`.
2. **Unauthorized wallet (e.g., Account `#3`) attempts to vote / propose / deposit** → rejected (`NotMember`).
3. **Same member votes twice** → second vote rejected (`AlreadyVoted`).
4. **Enough approval votes (`> 50%` of all registered members)** → stays `0 (Active)` until deadline, becomes `1 (Approved)` after deadline.
5. **Approved proposal executed after deadline** → keeper (or manual `executeProposal`) transfers exact ETH to recipient and sets `3 (Executed)`.
6. **Insufficient approvals (including 50% tie, e.g., 2 of 4)** → `2 (Rejected)`, execution blocked (`QuorumNotReached`).
7. **Treasury has insufficient ETH** → execution fails safely (`InsufficientTreasuryBalance`), keeper logs a skip warning, and succeeds once treasury is topped up.
8. **Already-executed proposal triggered again** → rejected (`AlreadyExecuted`), no duplicate transfer.

---

## 5. Common Demo Gotchas

- **Restarted local Hardhat node**: Re-run `npm run deploy:local`, and in MetaMask go to **Settings → Advanced → Clear activity tab data** so MetaMask resets its cached nonce.
- **MetaMask local network settings**: RPC URL `http://127.0.0.1:8545`, Chain ID `31337`, Currency `ETH`. Import Account `#0`, `#1`, `#2` (members) and `#3` (non-member) from Terminal 1 for multi-wallet demos.
- **Secrets**: Never commit `contracts/.env` (ignored by `.gitignore`).
