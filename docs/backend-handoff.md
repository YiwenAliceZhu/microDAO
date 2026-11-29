# MicroDAO Backend — Frontend Handoff & Technical Summary

## 1. Integration Files (`contracts/exports/`)

Running `npm run deploy:local` or `npm run deploy:sepolia` inside `contracts/` updates:

| File | Purpose |
|---|---|
| `contracts/exports/MicroDAO.abi.json` | Contract ABI for `ethers.Contract` |
| `contracts/exports/deployments.json` | Deployed `address`, `chainId`, `members`, and `votingDuration` keyed by network (`localhost`, `sepolia`) — created on first deploy |
| `contracts/exports/errorMessages.json` | Maps Solidity custom error names to user-friendly UI messages |

> **Note for React / Vite**: Copy `contracts/exports/*` into `frontend/src/contracts/` (or allow parent imports via Vite `server.fs.allow`), and store the deployed contract address in `frontend/.env` (e.g., `VITE_DAO_ADDRESS`) so the frontend still builds cleanly before a local deploy.

---

## 2. Minimal `ethers.js` v6 Integration

```js
import { ethers } from "ethers";
import abi from "./contracts/MicroDAO.abi.json";
import errorMessages from "./contracts/errorMessages.json";

const daoInterface = new ethers.Interface(abi);

// Call inside a wallet-connect handler or React hook
export async function getDaoContract(contractAddress) {
  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  return new ethers.Contract(contractAddress, abi, signer);
}

// Example calls once connected:
// const treasuryWei = await dao.getTreasuryBalance();
// const proposalCount = Number(await dao.getProposalCount());
// const requiredVotes = Number(await dao.getRequiredApprovals());
// const status = Number(await dao.getProposalStatus(0)); // 0=Active, 1=Approved, 2=Rejected, 3=Executed
// const alreadyVoted = await dao.hasVoted(0, await signer.getAddress());
//
// await (await dao.deposit({ value: ethers.parseEther("0.5") })).wait();
// await (await dao.createProposal(recipient, ethers.parseEther("0.2"), "Club snacks")).wait();
// await (await dao.vote(0, true)).wait();
// await (await dao.executeProposal(0)).wait(); // manual fallback (keeper also runs automatically)

// Standalone error decoder for UI toasts (works before or after wallet connection)
export function decodeDaoError(err) {
  if (err?.revert?.name && errorMessages[err.revert.name]) {
    return errorMessages[err.revert.name];
  }
  const data = err?.data || err?.info?.error?.data?.data || err?.info?.error?.data;
  if (typeof data === "string" && data.startsWith("0x")) {
    try {
      const parsed = daoInterface.parseError(data);
      if (parsed?.name && errorMessages[parsed.name]) {
        return errorMessages[parsed.name];
      }
    } catch {}
  }
  return err?.shortMessage || err?.message || "Transaction failed.";
}
```

---

## 3. Contract Rules & Architecture Notes (for Technical Report)

- **Interface Compliance**: Implements 100% of `IMicroDAO` (`deposit`, `createProposal`, `vote`, `executeProposal`, `getProposal`, `getProposalCount`, `getTreasuryBalance`, `isMember`) plus UI helpers (`getProposalStatus`, `hasVoted`, `getMembers`, `getMemberCount`, `getRequiredApprovals`, `votingDuration`).
- **Access Control**: Fixed member list configured at deployment. `deposit()`, `receive()`, `createProposal()`, and `vote()` are restricted via `onlyMember`. `executeProposal()` is permissionless so either a member or the off-chain keeper can trigger approved payouts after the deadline.
- **Voting Threshold**: Strict majority of all registered members: `yesVotes >= (memberCount / 2) + 1` (e.g., 2/3, 3/4, 3/5). Ties are rejected.
- **Automatic Execution Model**: Because EVM contracts cannot self-trigger transactions, `contracts/scripts/keeper.ts` polls approved proposals past their deadline and invokes `executeProposal(id)` automatically when treasury funds are sufficient.
- **Security Controls**: OpenZeppelin `ReentrancyGuard`, Checks-Effects-Interactions (`executed = true` before ETH `.call`), zero-address/self-address/zero-amount/duplicate-member validation, and safe failure on insufficient treasury balance (proposal stays executable if funded later).
