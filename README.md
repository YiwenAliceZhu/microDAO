# MicroDAO — Decentralized Club Treasury Management

## Project Overview

MicroDAO is a decentralized application (DApp) that enables club members to collectively manage treasury funds through blockchain-based proposals, voting, and execution.

## Core Features

- MetaMask wallet connection
- Treasury balance display
- ETH deposits (registered members)
- Spending proposal creation with fixed voting deadlines
- One-member-one-vote governance (`> 50%` strict majority of registered members)
- Automatic & manual execution of approved proposals after the voting deadline
- Transparent on-chain events and transaction records

## Technology Stack

- **Frontend**: React, JavaScript, `ethers.js` v6, MetaMask
- **Backend / Smart Contracts**: Solidity `0.8.24`, Hardhat, TypeScript, OpenZeppelin `ReentrancyGuard`
- **Networks**: Local Hardhat Node (development/testing) & Ethereum Sepolia Testnet (demo)
- **Version Control**: Git and GitHub

## Repository Structure

| Directory | Description |
|---|---|
| `contracts/` | Hardhat workspace: `src/` Solidity contracts, `test/` suite, `scripts/` deploy & keeper, `exports/` ABI & addresses |
| `frontend/` | React frontend and `ethers.js` integration |
| `docs/` | Frontend handoff guide and backend architecture notes |

## Development Workflow

- `main`: Stable, integrated project
- `frontend-dev`: Frontend and blockchain integration
- `backend-dev`: Smart contract, testing, deployment, and keeper development

## Getting Started (Backend)

```bash
cd contracts
npm install
cp .env.example .env
```

### Compile & Run Tests

```bash
npm run compile
npm test
npm run coverage
```

### Run Local Demo Environment

Open three terminals inside `contracts/`:

```bash
# Terminal 1 — start local Hardhat blockchain (20 pre-funded accounts)
npm run node

# Terminal 2 — deploy MicroDAO, seed 1 ETH treasury, and generate contracts/exports/*
npm run deploy:local

# Terminal 3 — (optional) start auto-executor keeper for approved proposals
npm run keeper:local
```

### Deploy to Sepolia Testnet

Fill in `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`, `INITIAL_MEMBERS`, and (optionally) `ETHERSCAN_API_KEY` in `contracts/.env`, then run:

```bash
npm run deploy:sepolia
npm run keeper:sepolia   # optional auto-executor for approved proposals
```

- Frontend integration (`ethers.js` v6): [`docs/backend-handoff.md`](docs/backend-handoff.md)
- Backend testing & demo checklist: [`docs/BE-testing-guide.md`](docs/BE-testing-guide.md)
