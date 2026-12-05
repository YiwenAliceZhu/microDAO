# Frontend Integration Guide

## Contract Exports

`contracts/exports/` holds the contract interface files shared with the frontend (`MicroDAO.abi.json` and `deployments.json` are written by `deploy.ts`; `errorMessages.json` is static):

| File | Purpose |
|---|---|
| `contracts/exports/MicroDAO.abi.json` | Contract ABI for `ethers.Contract` |
| `contracts/exports/deployments.json` | Deployed `address`, `chainId`, `members`, and `votingDuration` keyed by network (`localhost`, `sepolia`), created on deploy |
| `contracts/exports/errorMessages.json` | Maps Solidity custom error names to user-facing messages |

The frontend keeps its own copy of `MicroDAO.abi.json` and `errorMessages.json` in `frontend/src/contracts/` and reads the deployed contract address from `VITE_CONTRACT_ADDRESS` in `frontend/.env`.

Whenever the contract ABI or error message mappings are updated,
synchronize the frontend copies with the latest contract exports.

Run the following commands from the repository root:

```bash
cp contracts/exports/MicroDAO.abi.json frontend/src/contracts/
cp contracts/exports/errorMessages.json frontend/src/contracts/
```

Update `VITE_CONTRACT_ADDRESS` in `frontend/.env` whenever
the contract is redeployed to a different address.

## Minimal `ethers.js` v6 Example

```js
import { ethers } from 'ethers';
import abi from './contracts/MicroDAO.abi.json';
import errorMessages from './contracts/errorMessages.json';

const daoInterface = new ethers.Interface(abi);

export async function getDaoContract(contractAddress) {
  const provider = new ethers.BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  return new ethers.Contract(contractAddress, abi, signer);
}

export function decodeDaoError(err) {
  if (err?.revert?.name && errorMessages[err.revert.name]) {
    return errorMessages[err.revert.name];
  }
  const data = err?.data || err?.info?.error?.data?.data || err?.info?.error?.data;
  if (typeof data === 'string' && data.startsWith('0x')) {
    try {
      const parsed = daoInterface.parseError(data);
      if (parsed?.name && errorMessages[parsed.name]) {
        return errorMessages[parsed.name];
      }
    } catch {}
  }
  return err?.shortMessage || err?.message || 'Transaction failed.';
}
```

## Contract Design Notes

- Interface: `MicroDAO` implements `IMicroDAO` (`deposit`, `createProposal`, `vote`, `executeProposal`, `getProposal`, `getProposalCount`, `getTreasuryBalance`, `isMember`) along with view helpers (`getProposalStatus`, `hasVoted`, `getMembers`, `getMemberCount`, `getRequiredApprovals`, `votingDuration`).
- Access control: Membership is fixed at deployment. `deposit()`, `receive()`, `createProposal()`, and `vote()` require `onlyMember`, while `executeProposal()` is permissionless so any member or the keeper script can trigger approved payouts after the deadline.
- Voting threshold: A proposal passes only if `yesVotes >= (memberCount / 2) + 1` (strictly more than half of all registered members; ties are rejected).
- Post-deadline execution: Since EVM contracts cannot trigger transactions on their own, `contracts/scripts/keeper.ts` polls approved proposals after their deadline and calls `executeProposal(id)` when treasury funds are sufficient.
- Safety checks: `executeProposal` uses OpenZeppelin `ReentrancyGuard` and sets `executed = true` before transferring ETH via `.call`. Zero-address, self-address, zero-amount, and duplicate-member inputs are rejected, and underfunded proposals revert without marking the proposal executed so they can be retried after a deposit.
