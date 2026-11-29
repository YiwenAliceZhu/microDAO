// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IMicroDAO {
    enum ProposalStatus {
        Active,
        Approved,
        Rejected,
        Executed
    }

    // Events
    event Deposited(address indexed sender, uint256 amount, uint256 newBalance);
    event ProposalCreated(
        uint256 indexed proposalId,
        address indexed proposer,
        address indexed recipient,
        uint256 amount,
        string description,
        uint256 deadline
    );
    event VoteCast(
        uint256 indexed proposalId,
        address indexed voter,
        bool support,
        uint256 yesVotes,
        uint256 noVotes
    );
    event ProposalExecuted(
        uint256 indexed proposalId,
        address indexed executor,
        address indexed recipient,
        uint256 amount
    );

    // State-changing functions
    function deposit() external payable;

    function createProposal(
        address recipient,
        uint256 amount,
        string calldata description
    ) external;

    function vote(uint256 proposalId, bool support) external;

    function executeProposal(uint256 proposalId) external;

    // Read-only functions
    function getProposal(uint256 proposalId)
        external
        view
        returns (
            address recipient,
            uint256 amount,
            string memory description,
            uint256 yesVotes,
            uint256 noVotes,
            uint256 deadline,
            bool executed
        );

    function getProposalCount() external view returns (uint256);

    function getTreasuryBalance() external view returns (uint256);

    function isMember(address account) external view returns (bool);

    // Extended read-only helpers for frontend & keeper
    function hasVoted(uint256 proposalId, address voter) external view returns (bool);

    function getProposalStatus(uint256 proposalId) external view returns (ProposalStatus);

    function getMembers() external view returns (address[] memory);

    function getMemberCount() external view returns (uint256);

    function getRequiredApprovals() external view returns (uint256);

    function votingDuration() external view returns (uint256);
}
