
import { ethers } from "ethers";

import abi from "../contracts/MicroDAO.abi.json";
import errorMessages from "../contracts/errorMessages.json";

import { CHAIN_ID, NETWORK_NAME } from "./network";

// 1. Configuration

const RPC_URL = import.meta.env.VITE_ALCHEMY_URL;

const CONTRACT_ADDRESS =
    import.meta.env.VITE_CONTRACT_ADDRESS;

const daoInterface = new ethers.Interface(abi);

const PROPOSAL_STATUS = [
    "Active",
    "Approved",
    "Rejected",
    "Executed"
];

let readProvider;

// 2. Contract connections

// Validate the deployed contract address.
function validateContractAddress() {
    if (
        !CONTRACT_ADDRESS ||
        !ethers.isAddress(CONTRACT_ADDRESS) ||
        CONTRACT_ADDRESS === ethers.ZeroAddress
    ) {
        throw new Error(
            "MicroDAO contract address is not configured correctly."
        );
    }
}

// Provider for reading blockchain data.
// Does not require MetaMask.
function getReadProvider() {
    if (!RPC_URL) {
        throw new Error("RPC endpoint is not configured.");
    }

    if (!readProvider) {
        readProvider = new ethers.JsonRpcProvider(RPC_URL);
    }

    return readProvider;
}

// Return a read-only contract instance.
export async function getReadContract() {
    validateContractAddress();

    const provider = getReadProvider();

    const network = await provider.getNetwork();

    if (network.chainId !== BigInt(CHAIN_ID)) {
        throw new Error(
            `RPC endpoint must connect to ${NETWORK_NAME}.`
        );
    }

    const code = await provider.getCode(CONTRACT_ADDRESS);

    if (code === "0x") {
        throw new Error(
            `MicroDAO is not deployed at this address on ${NETWORK_NAME}.`
        );
    }

    return new ethers.Contract(
        CONTRACT_ADDRESS,
        abi,
        provider
    );
}

// Return a contract instance connected to the
// current MetaMask signer.
export async function getWriteContract() {
    validateContractAddress();

    if (!window.ethereum) {
        throw new Error("Please install MetaMask.");
    }

    const provider = new ethers.BrowserProvider(
        window.ethereum
    );

    const network = await provider.getNetwork();

    if (network.chainId !== BigInt(CHAIN_ID)) {
        throw new Error(
            `Please switch MetaMask to ${NETWORK_NAME}.`
        );
    }

    const accounts = await provider.send(
        "eth_accounts",
        []
    );

    if (accounts.length === 0) {
        throw new Error("Please connect your wallet.");
    }

    const code = await provider.getCode(CONTRACT_ADDRESS);

    if (code === "0x") {
        throw new Error(
            "No contract found at the configured address."
        );
    }

    const signer = await provider.getSigner(accounts[0]);

    return new ethers.Contract(
        CONTRACT_ADDRESS,
        abi,
        signer
    );
}

// 3. Error handling

export function decodeDaoError(error) {
    // MetaMask transaction rejection
    if (
        error?.code === "ACTION_REJECTED" ||
        error?.code === 4001 ||
        error?.info?.error?.code === 4001
    ) {
        return "Transaction rejected by user.";
    }

    // Insufficient wallet funds
    if (error?.code === "INSUFFICIENT_FUNDS") {
        return "Your wallet does not have enough ETH for this transaction and gas fees.";
    }

    // Solidity custom error already decoded by ethers
    const errorName = error?.revert?.name;

    if (errorName && errorMessages[errorName]) {
        return errorMessages[errorName];
    }

    // Possible locations of encoded Solidity errors
    const errorData = [
        error?.data,
        error?.error?.data,
        error?.info?.error?.data,
        error?.info?.error?.data?.data
    ];

    for (const data of errorData) {
        if (
            typeof data === "string" &&
            data.startsWith("0x")
        ) {
            try {
                const parsed = daoInterface.parseError(data);

                if (
                    parsed?.name &&
                    errorMessages[parsed.name]
                ) {
                    return errorMessages[parsed.name];
                }
            } catch {
                // Try the next error-data location.
            }
        }
    }

    return (
        error?.shortMessage ||
        error?.reason ||
        error?.message ||
        "An unexpected blockchain error occurred."
    );
}

// 4. Read functions: treasury and membership

export async function getTreasuryBalance() {
    const dao = await getReadContract();

    const balanceWei = await dao.getTreasuryBalance();

    return ethers.formatEther(balanceWei);
}

export async function getMemberCount() {
    const dao = await getReadContract();

    return Number(await dao.getMemberCount());
}

export async function getMembers() {
    const dao = await getReadContract();

    return Array.from(await dao.getMembers());
}

export async function isMember(walletAddress) {
    if (!walletAddress) {
        return false;
    }

    const dao = await getReadContract();

    return await dao.isMember(walletAddress);
}

export async function getRequiredApprovals() {
    const dao = await getReadContract();

    return Number(await dao.getRequiredApprovals());
}

export async function getVotingDuration() {
    const dao = await getReadContract();

    return Number(await dao.votingDuration());
}

// 5. Read functions: proposals and votes

export async function getProposalCount() {
    const dao = await getReadContract();

    return Number(await dao.getProposalCount());
}

export async function hasVoted(
    proposalId,
    walletAddress
) {
    if (!walletAddress) {
        return false;
    }

    const dao = await getReadContract();

    return await dao.hasVoted(
        proposalId,
        walletAddress
    );
}

// Internal helper that retrieves and formats a proposal.
// Accepting an existing contract avoids creating a new
// contract instance for every proposal.
async function loadProposal(
    dao,
    proposalId,
    walletAddress = "",
    overrides = {}
) {
    const [
        proposal,
        statusCode,
        alreadyVoted
    ] = await Promise.all([
        dao.getProposal(proposalId, overrides),

        dao.getProposalStatus(proposalId, overrides),

        walletAddress
            ? dao.hasVoted(
                proposalId,
                walletAddress,
                overrides
            )
            : Promise.resolve(false)
    ]);

    const status = PROPOSAL_STATUS[Number(statusCode)];

    if (status === undefined) {
        throw new Error("Unknown proposal status.");
    }

    // Convert the Solidity response into the format
    // expected by our existing React components.
    return {
        id: Number(proposalId),

        description: proposal.description,

        recipient: proposal.recipient,

        amount: ethers.formatEther(proposal.amount),

        votesFor: Number(proposal.yesVotes),

        votesAgainst: Number(proposal.noVotes),

        deadline: Number(proposal.deadline),

        status: status,

        executed: proposal.executed,

        hasVoted: alreadyVoted
    };
}

// Retrieve one proposal.
export async function getProposal(
    proposalId,
    walletAddress = ""
) {
    const dao = await getReadContract();

    const blockTag =
        await getReadProvider().getBlockNumber();

    return await loadProposal(
        dao,
        proposalId,
        walletAddress,
        { blockTag }
    );
}

// Retrieve all proposals.
export async function getProposals(
    walletAddress = ""
) {
    const dao = await getReadContract();

    const blockTag =
        await getReadProvider().getBlockNumber();

    const overrides = { blockTag };

    const proposalCount = Number(
        await dao.getProposalCount(overrides)
    );

    const requests = Array.from(
        { length: proposalCount },
        (_, id) => loadProposal(
            dao,
            id,
            walletAddress,
            overrides
        )
    );

    return await Promise.all(requests);
}

// 6. Read all dashboard data

export async function getDashboardData(
    walletAddress = ""
) {
    const dao = await getReadContract();

    // Read from the same block so that all dashboard
    // values represent a consistent blockchain state.
    const block = await getReadProvider().getBlock("latest");

    if (!block) {
        throw new Error("Unable to retrieve blockchain data.");
    }

    const overrides = {
        blockTag: block.number
    };

    const [
        balanceWei,
        memberCount,
        requiredApprovals,
        votingDuration,
        proposalCount,
        memberStatus
    ] = await Promise.all([
        dao.getTreasuryBalance(overrides),

        dao.getMemberCount(overrides),

        dao.getRequiredApprovals(overrides),

        dao.votingDuration(overrides),

        dao.getProposalCount(overrides),

        walletAddress
            ? dao.isMember(walletAddress, overrides)
            : Promise.resolve(false)
    ]);

    const proposalRequests = Array.from(
        { length: Number(proposalCount) },
        (_, id) => loadProposal(
            dao,
            id,
            walletAddress,
            overrides
        )
    );

    const proposals = await Promise.all(
        proposalRequests
    );

    return {
        treasuryBalance: ethers.formatEther(balanceWei),

        memberCount: Number(memberCount),

        requiredApprovals: Number(requiredApprovals),

        votingDuration: Number(votingDuration),

        proposalCount: Number(proposalCount),

        isMember: memberStatus,

        proposals: proposals,

        blockTimestamp: block.timestamp,

        activeProposalCount: proposals.filter(
            proposal => proposal.status === "Active"
        ).length
    };
}

// 7. Transaction helper

// Convert an ETH amount into Wei.
function parsePositiveAmount(amount) {
    const value = ethers.parseEther(String(amount));

    if (value <= 0n) {
        throw new Error(
            "Amount must be greater than 0 ETH."
        );
    }

    return value;
}

// Submit a transaction and wait for confirmation.
//
// onSubmitted is an optional callback that allows
// the frontend to display the pending transaction hash.
async function sendTransaction(
    transactionFunction,
    onSubmitted
) {
    try {
        const dao = await getWriteContract();

        const tx = await transactionFunction(dao);

        if (typeof onSubmitted === "function") {
            onSubmitted(tx.hash);
        }

        const receipt = await tx.wait();

        if (!receipt || receipt.status !== 1) {
            throw new Error("Transaction was unsuccessful.");
        }

        return receipt;

    } catch (error) {
        throw new Error(
            decodeDaoError(error),
            { cause: error }
        );
    }
}

// 8. Write functions

// Deposit ETH into the DAO treasury.
// Registered members only.
export async function deposit(
    amount,
    onSubmitted
) {
    const value = parsePositiveAmount(amount);

    return await sendTransaction(
        dao => dao.deposit({
            value: value
        }),
        onSubmitted
    );
}

// Create a new spending proposal.
// Registered members only.
export async function createProposal(
    recipient,
    amount,
    description,
    onSubmitted
) {
    if (
        !ethers.isAddress(recipient) ||
        recipient === ethers.ZeroAddress
    ) {
        throw new Error("Invalid recipient address.");
    }

    if (
        recipient.toLowerCase() ===
        CONTRACT_ADDRESS?.toLowerCase()
    ) {
        throw new Error(
            "The DAO contract cannot be its own recipient."
        );
    }

    if (
        typeof description !== "string" ||
        !description.trim()
    ) {
        throw new Error("Description cannot be empty.");
    }

    const value = parsePositiveAmount(amount);

    return await sendTransaction(
        dao => dao.createProposal(
            recipient,
            value,
            description.trim()
        ),
        onSubmitted
    );
}

// Vote For or Against a proposal.
// Registered members only.
export async function vote(
    proposalId,
    support,
    onSubmitted
) {
    if (typeof support !== "boolean") {
        throw new Error("Invalid voting choice.");
    }

    return await sendTransaction(
        dao => dao.vote(
            proposalId,
            support
        ),
        onSubmitted
    );
}

// Execute an approved proposal.
// Membership is not required.
export async function executeProposal(
    proposalId,
    onSubmitted
) {
    return await sendTransaction(
        dao => dao.executeProposal(proposalId),
        onSubmitted
    );
}
