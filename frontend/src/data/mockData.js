export const mockVotingDuration = 120; // seconds

const now = Math.floor(Date.now() / 1000);

export const mockTreasuryBalance = "0.25";

export const mockMemberCount = 5;

export const mockProposals = [
    {
        id: 1,
        description: "Fund club welcome event",
        recipient: "0x1111111111111111111111111111111111111111",
        amount: "0.05",
        votesFor: 2,
        votesAgainst: 1,
        status: "Active",
        deadline: now + mockVotingDuration,
        voters: []
    },
    {
        id: 2,
        description: "Purchase workshop supplies",
        recipient: "0x2222222222222222222222222222222222222222",
        amount: "0.02",
        votesFor: 1,
        votesAgainst: 1,
        status: "Active",
        deadline: now + mockVotingDuration,
        voters: []
    },
    {
        id: 3,
        description: "Reimburse previous event expenses",
        recipient: "0x3333333333333333333333333333333333333333",
        amount: "0.03",
        votesFor: 3,
        votesAgainst: 0,
        status: "Executed",
        deadline: now - 60,
        voters: []
    }
];