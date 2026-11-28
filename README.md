# MicroDAO — Decentralized Club Treasury Management

## Project Overview

MicroDAO is a decentralized application (DApp) that enables club members to collectively manage treasury funds through blockchain-based proposals, voting, and execution.

## Core Features

- MetaMask wallet connection
- Treasury balance display
- ETH deposits
- Spending proposal creation
- Member voting
- Approved proposal execution
- Transparent on-chain transaction records

## Technology Stack

- Frontend: React, Vite, JavaScript, HTML, CSS
- Backend: Solidity smart contracts
- Blockchain: Ethereum Sepolia Testnet
- Blockchain Integration: Web3, Alchemy, MetaMask
- Version Control: Git and GitHub

## Repository Structure

| Directory | Description |
|---|---|
| `frontend/` | React frontend and blockchain integration |
| `contracts/` | Solidity smart contracts |
| `docs/` | Project documentation and contract interface specifications |

## Development Workflow

- `main`: Stable, integrated project
- `frontend-dev`: Frontend and blockchain integration
- `backend-dev`: Smart contract development

## Getting Started

### Prerequisites

- Node.js and npm
- MetaMask browser extension
- Ethereum Sepolia test network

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
6. Connect MetaMask and select the Ethereum Sepolia network.

### Environment Configuration

Copy `frontend/.env.example` to `frontend/.env` and configure the following variables when the smart contract is deployed:

- `VITE_ALCHEMY_URL`
- `VITE_CONTRACT_ADDRESS`

The current frontend prototype does not require a deployed smart contract.

## Project Status

### Implemented

- React frontend using Vite
- MetaMask wallet connection
- Automatic wallet restoration
- Account and network change detection
- Treasury dashboard
- Proposal cards and status filters
- Proposal creation and deposit forms
- Simulated voting and proposal execution
- Input validation and operation feedback

### Pending

- Final smart contract interface specification
- Smart contract deployment on Sepolia
- Blockchain read and write integration
- On-chain membership verification
- Transaction confirmation and event handling
- End-to-end integration testing

### Demo Mode

The current frontend uses simulated treasury and proposal data. Wallet connection is real, but DAO operations do not send blockchain transactions or transfer ETH. Simulated data resets when the page is refreshed.