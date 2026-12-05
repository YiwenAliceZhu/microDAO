# MicroDAO: Decentralized Club Treasury Management

## Project Overview

MicroDAO is a decentralized application (DApp) that enables club members to collectively manage treasury funds through blockchain-based proposals, voting, and execution.

## Core Features

- MetaMask wallet connection
- Treasury balance display
- ETH deposits (registered members)
- Spending proposal creation with fixed voting deadlines
- One-member-one-vote governance (`> 50%` strict majority of registered members)
- Keeper-assisted automatic & manual execution of approved proposals after the voting deadline
- Transparent on-chain events and transaction records

## Technology Stack

- **Frontend**: React, Vite, JavaScript, HTML, CSS 
- **Backend / Smart Contracts**: Solidity `0.8.24`, Hardhat, TypeScript, OpenZeppelin `ReentrancyGuard`
- **Blockchain Integration**: `ethers.js` v6, Alchemy, MetaMask
- **Networks**: Local Hardhat Node (development/testing) & Ethereum Sepolia Testnet (demo)
- **Version Control**: Git and GitHub

## Repository Structure

| Directory | Description |
|---|---|
| `contracts/` | Hardhat workspace: `src/` Solidity contracts, `test/` suite, `scripts/` deploy & keeper, `exports/` ABI & addresses |
| `frontend/` | React frontend and `ethers.js` integration |
| `docs/` | Frontend integration guide and backend testing guide |

## Development Workflow

- `main`: Stable, integrated project
- `frontend-dev`: Frontend and blockchain integration
- `backend-dev`: Smart contract, testing, deployment, and keeper development

## Prerequisites

- Node.js and npm
- MetaMask browser extension
- Access to Ethereum Sepolia test network or a local Hardhat network

## Getting Started (Frontend)

### Run the Frontend

1. Clone the repository.
2. Navigate to the `frontend/` directory.
3. Install dependencies:

    ```bash
    npm install
    ```

4. Start the development server:

    ```bash
    npm run dev
    ```

5. Open the local URL displayed in the terminal.
6. Connect MetaMask and switch to the configured network (Sepolia or Hardhat Local).

### Environment Configuration

Copy `frontend/.env.example` to `frontend/.env` and configure the target network and deployed contract:

- `VITE_CHAIN_ID` (`11155111` for Sepolia, `31337` for local Hardhat)
- `VITE_NETWORK_NAME` (`Sepolia` or `Hardhat Local`)
- `VITE_ALCHEMY_URL`
- `VITE_CONTRACT_ADDRESS`

For local Hardhat testing, configure `frontend/.env` as follows:

    VITE_CHAIN_ID=31337
    VITE_NETWORK_NAME=Hardhat Local
    VITE_ALCHEMY_URL=http://127.0.0.1:8545
    VITE_CONTRACT_ADDRESS=<deployed contract address>

The deployed contract address can be found in
`contracts/exports/deployments.json` after deployment.

## Getting Started (Backend)

### Installation and Configuration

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
# Terminal 1: start local Hardhat blockchain (20 pre-funded accounts)
npm run node

# Terminal 2: deploy MicroDAO, seed treasury with 1 ETH by default if the deployer is a registered member, and generate contracts/exports/*
npm run deploy:local

# Terminal 3: optional auto-executor keeper for approved proposals
npm run keeper:local
```

### Deploy to Sepolia Testnet

Fill in `SEPOLIA_RPC_URL`, `DEPLOYER_PRIVATE_KEY`, `INITIAL_MEMBERS`, and (optionally) `ETHERSCAN_API_KEY` in `contracts/.env`, then run:

```bash
npm run deploy:sepolia
npm run keeper:sepolia   # optional auto-executor for approved proposals
```

## Additional Documentation

- Frontend integration (`ethers.js` v6): [`Frontend Integration Guide`](docs/frontend-integration-guide.md)
- Backend testing & demo checklist: [`Backend Testing Guide`](docs/backend-testing-guide.md)
