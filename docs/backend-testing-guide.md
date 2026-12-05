# Backend Testing Guide

## Automated Tests and Coverage

Run inside `contracts/`:

```bash
npm run compile
npm test
npm run coverage
```

Expected output:
- All 14 tests in `contracts/test/MicroDAO.test.ts` pass (membership, deposits, proposals, voting, quorum, execution, timing, reentrancy, and keeper behavior).
- `MicroDAO.sol` reaches 100% statement, function, and line coverage.

## Local Setup and Keeper

Open three terminals inside `contracts/`:

```bash
# Terminal 1: start local Ethereum node (20 pre-funded accounts)
npm run node

# Terminal 2: deploy with a short 20s voting window for quick manual testing
VOTING_DURATION_SECONDS=20 npm run deploy:local

# Terminal 3: run the auto-executor keeper
npm run keeper:local
```
For Windows PowerShell users, replace the Terminal 2 command with:

```powershell
$env:VOTING_DURATION_SECONDS="20"
npm.cmd run deploy:local
```

The deploy script prints the contract address (`chainId: 31337`), writes `contracts/exports/MicroDAO.abi.json` and `contracts/exports/deployments.json`, and seeds `1.0 ETH` into the treasury on localhost.

### Quick Console Smoke Test

In a 4th terminal inside `contracts/`:

```bash
npx hardhat console --network localhost
```

```js
const dep = require('./exports/deployments.json').localhost;
const dao = await ethers.getContractAt('MicroDAO', dep.address);
const [m0, m1, , , recipient] = await ethers.getSigners();

await dao.connect(m0).createProposal(recipient.address, ethers.parseEther('0.2'), 'Club snacks');
await dao.connect(m0).vote(0, true);
await dao.connect(m1).vote(0, true);
// Wait ~20s for Terminal 3 (keeper) to execute proposal #0
ethers.formatEther(await dao.getTreasuryBalance()); // "0.8"
```

## Sepolia Testnet Deployment

1. Copy `contracts/.env.example` to `contracts/.env`.
2. Set `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`, `INITIAL_MEMBERS` (comma-separated wallet addresses), and optional `ETHERSCAN_API_KEY`.
3. Leave `INITIAL_TREASURY_ETH=` blank unless the deployer wallet has extra Sepolia ETH to deposit.
4. Run inside `contracts/`:

```bash
npm run deploy:sepolia
npm run keeper:sepolia
```

## Manual Verification Checklist

1. Registered member creates a proposal: stored with `status = 0 (Active)` and `deadline = now + votingDuration`.
2. Unregistered wallet tries to vote, propose, or deposit: reverted with `NotMember`.
3. Same member votes twice: second vote reverted with `AlreadyVoted`.
4. Majority (`> 50%` of all registered members) votes Yes: stays `Active` until deadline, then becomes `1 (Approved)`.
5. Approved proposal executed after deadline: keeper or manual `executeProposal` sends ETH to the recipient and sets status to `3 (Executed)`.
6. Insufficient approvals (including a 50% tie such as 2 of 4): becomes `2 (Rejected)` and execution reverts with `QuorumNotReached`.
7. Treasury has insufficient ETH: execution reverts with `InsufficientTreasuryBalance`, keeper skips it with a log message, and execution succeeds once the treasury is topped up.
8. Already-executed proposal triggered again: reverted with `AlreadyExecuted` with no duplicate transfer.

## Common Local Demo Gotchas

- Restarting `npm run node` resets local chain state: re-run `npm run deploy:local`, and clear activity data in MetaMask (`Settings > Advanced > Clear activity tab data`) so nonces stay in sync.
- Local MetaMask network settings: RPC URL `http://127.0.0.1:8545`, Chain ID `31337`, Currency `ETH`.
- Keep `contracts/.env` uncommitted (ignored by `.gitignore`).
