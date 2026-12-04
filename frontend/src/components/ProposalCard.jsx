function ProposalCard({
    proposal,
    canInteract,
    canParticipate,
    requiredApprovals,
    currentTime,
    onVote,
    onExecute
}) {
    const totalVotes =
        proposal.votesFor + proposal.votesAgainst;

    const supportPercentage = totalVotes === 0
        ? 0
        : (proposal.votesFor / totalVotes) * 100;

    // voting button only clickable when conditions are met
    const canVote =
        canParticipate &&
        proposal.status === "Active" &&
        !proposal.hasVoted;

    const remainingSeconds = Math.max(
        0,
        proposal.deadline - currentTime
    );

    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    const countdown =
        `${minutes}:${String(seconds).padStart(2, "0")}`;

    const majorityReached =
        proposal.votesFor >= requiredApprovals;

    return (
        <article className="proposal-card">

            <div className="proposal-header">
                <span className="proposal-id">
                    Proposal #{proposal.id}
                </span>

                <span className={
                    `proposal-status status-${proposal.status.toLowerCase()}`
                }>
                    {proposal.status}
                </span>
            </div>

            <h3>{proposal.description}</h3>

            <p className="proposal-label">
                Requested Amount
            </p>

            <h2 className="proposal-amount">
                {proposal.amount} ETH
            </h2>

            <div className="proposal-recipient">
                <span>Recipient</span>

                <span title={proposal.recipient}>
                    {proposal.recipient.slice(0, 6)}
                    ...
                    {proposal.recipient.slice(-4)}
                </span>
            </div>

            <div className="proposal-deadline">
                {proposal.status === "Active" ? (
                    <span>Voting ends in: {countdown}</span>
                ) : (
                    <span>Voting closed</span>
                )}
            </div>

            <div className="voting-section">

                <div className="vote-count">
                    <span className="votes-for">
                        {proposal.votesFor} For
                    </span>

                    <span className="votes-against">
                        {proposal.votesAgainst} Against
                    </span>
                </div>

                <div className="vote-bar">
                    {totalVotes > 0 && (
                        <>
                            <div
                                className="vote-bar-for"
                                style={{
                                    width: `${supportPercentage}%`
                                }}
                            />

                            <div
                                className="vote-bar-against"
                                style={{
                                    width: `${100 - supportPercentage}%`
                                }}
                            />
                        </>
                    )}
                </div>

                <p className="vote-summary">
                    {totalVotes} total votes · {" "}
                    {supportPercentage.toFixed(0)}% support
                </p>

                <p className={
                    majorityReached
                        ? "approval-reached"
                        : "approval-pending"
                }>
                    {proposal.votesFor} / {requiredApprovals}
                    {" "}required approvals
                </p>

                {majorityReached && proposal.status === "Active" && (
                    <p className="proposal-note">
                        Majority reached. Waiting for voting deadline.
                    </p>
                )}

            </div>

            {proposal.status === "Active" && (
                <div className="proposal-actions">

                    <button
                        className="vote-for-button"
                        disabled={!canVote}
                        onClick={() => onVote(proposal.id, true)}
                    >
                        Vote For
                    </button>

                    <button
                        className="vote-against-button"
                        disabled={!canVote}
                        onClick={() => onVote(proposal.id, false)}
                    >
                        Vote Against
                    </button>

                </div>
            )}

            {proposal.status === "Active" &&
                proposal.hasVoted && (
                    <p className="proposal-note">
                        You have already voted.
                    </p>
                )
            }

            {proposal.status === "Approved" && (
                <button
                    className="execute-button"
                    disabled={!canInteract}
                    onClick={() => onExecute(proposal.id)}
                >
                    Execute Proposal
                </button>
            )}

            {proposal.status === "Executed" && (
                <p className="execution-note">
                    Proposal executed successfully.
                </p>
            )}

        </article>
    );
}

export default ProposalCard;