export const getMockProposalStatus = (
    proposal,
    requiredApprovals,
    currentTime
) => {
    if (proposal.status === "Executed") {
        return "Executed";
    }

    if (currentTime < proposal.deadline) {
        return "Active";
    }

    if (proposal.votesFor >= requiredApprovals) {
        return "Approved";
    }

    return "Rejected";
};