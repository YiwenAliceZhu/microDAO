import { useState } from 'react';
import ProposalCard from './ProposalCard';

function ProposalList({
    proposals,
    canInteract,
    canParticipate,
    requiredApprovals,
    currentTime,
    onVote,
    onExecute
}) {
    const [filter, setFilter] = useState("All");

    const filters = [
        "All",
        "Active",
        "Approved",
        "Rejected",
        "Executed"
    ];

    const filteredProposals = filter === "All"
        ? proposals
        : proposals.filter(
            proposal => proposal.status === filter
        );

    return (
        <section className="proposals-section">

            <div className="proposals-header">
                <h2>Proposals</h2>

                <span className="proposal-count">
                    {filteredProposals.length} proposals
                </span>
            </div>

            <div className="proposal-filters">

                {filters.map(option => (
                    <button
                        key={option}
                        className={
                            filter === option
                                ? "filter-button filter-selected"
                                : "filter-button"
                        }
                        onClick={() => setFilter(option)}
                    >
                        {option}
                    </button>
                ))}

            </div>

            {filteredProposals.length === 0 ? (
                <div className="empty-state">
                    No proposals found.
                </div>
            ) : (
                <div className="proposal-grid">

                    {filteredProposals.map(proposal => (
                        <ProposalCard
                            key={proposal.id}
                            proposal={proposal}
                            canInteract={canInteract}
                            canParticipate={canParticipate}
                            requiredApprovals={requiredApprovals}
                            currentTime={currentTime}
                            onVote={onVote}
                            onExecute={onExecute}
                        />
                    ))}

                </div>
            )}

        </section>
    );
}

export default ProposalList;