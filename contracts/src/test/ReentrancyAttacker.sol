// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IMicroDAO} from "../interfaces/IMicroDAO.sol";

/// @dev Test helper to verify ReentrancyGuard and TransferFailed handling.
contract ReentrancyAttacker {
    IMicroDAO public immutable dao;
    uint256 public targetProposalId;
    bool public attackEnabled;
    bool public rejectEth;
    bool public reentryAttempted;
    bool public reentrySucceeded;

    constructor(address _dao) {
        dao = IMicroDAO(_dao);
    }

    function setTarget(uint256 proposalId, bool _attackEnabled, bool _rejectEth) external {
        targetProposalId = proposalId;
        attackEnabled = _attackEnabled;
        rejectEth = _rejectEth;
        reentryAttempted = false;
        reentrySucceeded = false;
    }

    receive() external payable {
        if (rejectEth) revert("Refused ETH");
        if (attackEnabled) {
            attackEnabled = false;
            reentryAttempted = true;
            try dao.executeProposal(targetProposalId) {
                reentrySucceeded = true;
            } catch {}
        }
    }
}
