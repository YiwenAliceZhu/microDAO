function TreasuryDashboard({
    treasuryBalance,
    activeProposalCount,
    memberCount,
    requiredApprovals
}) {
    return (
        <section className="treasury-dashboard">

            <div className="stat-card">
                <p className="stat-label">
                    Treasury Balance
                </p>
                <h2 className="stat-value">
                    {treasuryBalance} ETH
                </h2>
            </div>

            <div className="stat-card">
                <p className="stat-label">
                    Active Proposals
                </p>
                <h2 className="stat-value">
                    {activeProposalCount}
                </h2>
            </div>

            <div className="stat-card">
                <p className="stat-label">
                    DAO Members
                </p>
                <h2 className="stat-value">
                    {memberCount}
                </h2>
            </div>

            <div className="stat-card">
                <p className="stat-label">
                    Required Approvals
                </p>
                <h2 className="stat-value">
                    {requiredApprovals} of {memberCount}
                </h2>
            </div>

        </section>
    );
}

export default TreasuryDashboard;