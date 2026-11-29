// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IMicroDAO} from "./interfaces/IMicroDAO.sol";

/**
 * @title MicroDAO
 * @notice Minimal decentralized club treasury with fixed membership, one-member-one-vote
 *         proposals, strict majority (>50% of all members) approval, and deadline-gated payouts.
 */
contract MicroDAO is IMicroDAO, ReentrancyGuard {
    struct Proposal {
        address recipient;
        uint256 amount;
        string description;
        uint256 yesVotes;
        uint256 noVotes;
        uint256 deadline;
        bool executed;
    }

    // Custom errors (mapped to UI messages in exports/errorMessages.json)
    error NotMember();
    error ZeroDeposit();
    error InvalidRecipient();
    error InvalidAmount();
    error EmptyDescription();
    error ProposalNotFound(uint256 proposalId);
    error VotingClosed(uint256 proposalId, uint256 deadline);
    error VotingStillActive(uint256 proposalId, uint256 deadline);
    error AlreadyVoted(uint256 proposalId, address voter);
    error AlreadyExecuted(uint256 proposalId);
    error QuorumNotReached(uint256 proposalId, uint256 yesVotes, uint256 required);
    error InsufficientTreasuryBalance(uint256 available, uint256 required);
    error TransferFailed();
    error EmptyMemberList();
    error InvalidMemberAddress();
    error DuplicateMember(address member);
    error InvalidVotingDuration();

    uint256 public immutable override votingDuration;
    mapping(address => bool) public override isMember;
    mapping(uint256 => mapping(address => bool)) public override hasVoted;

    address[] private _memberList;
    Proposal[] private _proposals;

    modifier onlyMember() {
        if (!isMember[msg.sender]) revert NotMember();
        _;
    }

    modifier validProposal(uint256 proposalId) {
        if (proposalId >= _proposals.length) revert ProposalNotFound(proposalId);
        _;
    }

    /**
     * @param initialMembers Fixed list of authorized member wallet addresses.
     * @param _votingDuration Fixed voting duration (in seconds) per proposal.
     */
    constructor(address[] memory initialMembers, uint256 _votingDuration) {
        if (initialMembers.length == 0) revert EmptyMemberList();
        if (_votingDuration == 0) revert InvalidVotingDuration();

        for (uint256 i = 0; i < initialMembers.length; i++) {
            address member = initialMembers[i];
            if (member == address(0)) revert InvalidMemberAddress();
            if (isMember[member]) revert DuplicateMember(member);
            isMember[member] = true;
            _memberList.push(member);
        }

        votingDuration = _votingDuration;
    }

    /// @notice Allows registered members to deposit ETH directly to the contract address.
    receive() external payable onlyMember {
        _handleDeposit();
    }

    /// @inheritdoc IMicroDAO
    function deposit() external payable override onlyMember {
        _handleDeposit();
    }

    /// @inheritdoc IMicroDAO
    function createProposal(
        address recipient,
        uint256 amount,
        string calldata description
    ) external override onlyMember {
        if (recipient == address(0) || recipient == address(this)) revert InvalidRecipient();
        if (amount == 0) revert InvalidAmount();
        if (bytes(description).length == 0) revert EmptyDescription();

        uint256 proposalId = _proposals.length;
        uint256 deadline = block.timestamp + votingDuration;

        _proposals.push(
            Proposal({
                recipient: recipient,
                amount: amount,
                description: description,
                yesVotes: 0,
                noVotes: 0,
                deadline: deadline,
                executed: false
            })
        );

        emit ProposalCreated(proposalId, msg.sender, recipient, amount, description, deadline);
    }

    /// @inheritdoc IMicroDAO
    function vote(
        uint256 proposalId,
        bool support
    ) external override onlyMember validProposal(proposalId) {
        Proposal storage proposal = _proposals[proposalId];

        if (block.timestamp >= proposal.deadline) {
            revert VotingClosed(proposalId, proposal.deadline);
        }
        if (hasVoted[proposalId][msg.sender]) {
            revert AlreadyVoted(proposalId, msg.sender);
        }

        hasVoted[proposalId][msg.sender] = true;
        if (support) {
            proposal.yesVotes += 1;
        } else {
            proposal.noVotes += 1;
        }

        emit VoteCast(proposalId, msg.sender, support, proposal.yesVotes, proposal.noVotes);
    }

    /**
     * @inheritdoc IMicroDAO
     * @dev Permissionless so any member or the off-chain keeper can trigger approved payouts
     *      after the voting deadline. Uses Checks-Effects-Interactions + ReentrancyGuard.
     */
    function executeProposal(
        uint256 proposalId
    ) external override nonReentrant validProposal(proposalId) {
        Proposal storage proposal = _proposals[proposalId];

        if (proposal.executed) revert AlreadyExecuted(proposalId);
        if (block.timestamp < proposal.deadline) {
            revert VotingStillActive(proposalId, proposal.deadline);
        }

        uint256 required = getRequiredApprovals();
        if (proposal.yesVotes < required) {
            revert QuorumNotReached(proposalId, proposal.yesVotes, required);
        }
        if (address(this).balance < proposal.amount) {
            revert InsufficientTreasuryBalance(address(this).balance, proposal.amount);
        }

        proposal.executed = true;

        (bool success, ) = payable(proposal.recipient).call{value: proposal.amount}("");
        if (!success) revert TransferFailed();

        emit ProposalExecuted(proposalId, msg.sender, proposal.recipient, proposal.amount);
    }

    /// @inheritdoc IMicroDAO
    function getProposal(
        uint256 proposalId
    )
        external
        view
        override
        validProposal(proposalId)
        returns (
            address recipient,
            uint256 amount,
            string memory description,
            uint256 yesVotes,
            uint256 noVotes,
            uint256 deadline,
            bool executed
        )
    {
        Proposal storage p = _proposals[proposalId];
        return (
            p.recipient,
            p.amount,
            p.description,
            p.yesVotes,
            p.noVotes,
            p.deadline,
            p.executed
        );
    }

    /// @inheritdoc IMicroDAO
    function getProposalCount() external view override returns (uint256) {
        return _proposals.length;
    }

    /// @inheritdoc IMicroDAO
    function getTreasuryBalance() external view override returns (uint256) {
        return address(this).balance;
    }

    /// @inheritdoc IMicroDAO
    function getProposalStatus(
        uint256 proposalId
    ) external view override validProposal(proposalId) returns (ProposalStatus) {
        Proposal storage p = _proposals[proposalId];
        if (p.executed) return ProposalStatus.Executed;
        if (block.timestamp < p.deadline) return ProposalStatus.Active;
        if (p.yesVotes >= getRequiredApprovals()) return ProposalStatus.Approved;
        return ProposalStatus.Rejected;
    }

    /// @inheritdoc IMicroDAO
    function getMembers() external view override returns (address[] memory) {
        return _memberList;
    }

    /// @inheritdoc IMicroDAO
    function getMemberCount() external view override returns (uint256) {
        return _memberList.length;
    }

    /// @inheritdoc IMicroDAO
    function getRequiredApprovals() public view override returns (uint256) {
        return (_memberList.length / 2) + 1;
    }

    function _handleDeposit() private {
        if (msg.value == 0) revert ZeroDeposit();
        emit Deposited(msg.sender, msg.value, address(this).balance);
    }
}
