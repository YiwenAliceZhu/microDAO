import { useState, useEffect } from 'react';
import {
  connectWallet,
  getCurrentWalletConnected
} from './util/wallet';

import './App.css';
import WalletConnect from './components/WalletConnect';

import {
  mockTreasuryBalance,
  mockMemberCount,
  mockProposals
} from './data/mockData';

import TreasuryDashboard from './components/TreasuryDashboard';
import ProposalList from './components/ProposalList';

import CreateProposal from './components/CreateProposal';
import DepositForm from './components/DepositForm';

import { ethToWei, weiToEth } from './util/amount';

function App() {

  const [walletAddress, setWalletAddress] = useState("");
  const [isCorrectNetwork, setIsCorrectNetwork] = useState(false); const [status, setStatus] = useState("Checking wallet...");

  const [treasuryBalance, setTreasuryBalance] =
    useState(mockTreasuryBalance);

  const [proposals, setProposals] =
    useState(mockProposals);

  // const [memberCount, setMemberCount] =
  //   useState(mockMemberCount);
  const memberCount = mockMemberCount;

  const [activeForm, setActiveForm] = useState(null);

  const [actionMessage, setActionMessage] = useState("");

  const displayProposals = proposals.map(proposal => ({
      ...proposal,

      hasVoted: proposal.voters.includes(
          walletAddress.toLowerCase()
      )
  }));

  const activeProposalCount = proposals.filter(
    proposal => proposal.status === "Active"
  ).length;


  const canInteract =
    Boolean(walletAddress) && isCorrectNetwork;


  useEffect(() => {

    let active = true;

    const refreshWallet = async () => {
      const info = await getCurrentWalletConnected();

      if (active) {
        setWalletAddress(info.address);
        setIsCorrectNetwork(info.isCorrectNetwork);
        setStatus(info.status);
      }
    };

    refreshWallet();

    const provider = window.ethereum;

    // when either occurs, refreshWallet() is triggered
    if (provider) {
      provider.on("accountsChanged", refreshWallet);
      provider.on("chainChanged", refreshWallet);
    }

    // clean up extra listeners
    return () => {
      active = false;

      if (provider) {
        provider.removeListener(
          "accountsChanged", refreshWallet
        );
        provider.removeListener(
          "chainChanged", refreshWallet
        );
      }
    };

  }, []);

  const connectWalletPressed = async () => {
    const info = await connectWallet();

    setWalletAddress(info.address);
    setIsCorrectNetwork(info.isCorrectNetwork);
    setStatus(info.status);
  };

  const handleVote = (proposalId, support) => {
    if (!canInteract) {
        setActionMessage("Connect your wallet to Sepolia first.");
        return;
    }

    const voter = walletAddress.toLowerCase();

    const proposal = proposals.find(
        item => item.id === proposalId
    );

    if (!proposal || proposal.status !== "Active") {
        setActionMessage("This proposal is not active.");
        return;
    }

    if (proposal.voters.includes(voter)) {
        setActionMessage("You have already voted.");
        return;
    }

    setProposals(previousProposals =>
        previousProposals.map(item => {
            if (
                item.id !== proposalId ||
                item.status !== "Active" ||
                item.voters.includes(voter)
            ) {
                return item;
            }

            const votesFor =
                item.votesFor + (support ? 1 : 0);

            const votesAgainst =
                item.votesAgainst + (support ? 0 : 1);

            let newStatus = "Active";

            if (votesFor >= 3) {
                newStatus = "Passed";
            } else if (votesAgainst >= 3) {
                newStatus = "Rejected";
            }

            return {
                ...item,
                votesFor,
                votesAgainst,
                status: newStatus,
                voters: [...item.voters, voter]
            };
        })
    );

    setActionMessage(
        `Vote ${support ? "For" : "Against"} recorded (simulation).`
    );
};

  const handleExecute = (proposalId) => {
    if (!canInteract) {
        setActionMessage("Connect your wallet to Sepolia first.");
        return;
    }

    const proposal = proposals.find(
        item => item.id === proposalId
    );

    if (!proposal) {
        setActionMessage("Proposal not found.");
        return;
    }

    if (proposal.status !== "Passed") {
        setActionMessage("Only passed proposals can be executed.");
        return;
    }

    const balanceWei = ethToWei(treasuryBalance);
    const amountWei = ethToWei(proposal.amount);

    if (amountWei > balanceWei) {
        setActionMessage("Insufficient treasury funds.");
        return;
    }

    setTreasuryBalance(
        weiToEth(balanceWei - amountWei)
    );

    setProposals(previousProposals =>
        previousProposals.map(item =>
            item.id === proposalId
                ? {
                    ...item,
                    status: "Executed"
                }
                : item
        )
    );

    setActionMessage(
        `Proposal #${proposalId} executed successfully (simulation).`
    );
};

  const handleCreateProposal = (proposalData) => {
    if (!canInteract) {
        setActionMessage("Connect your wallet to Sepolia first.");
        return;
    }

    setProposals(previousProposals => {
        const nextId = previousProposals.reduce(
            (maxId, proposal) =>
                Math.max(maxId, proposal.id),
            0
        ) + 1;

        const newProposal = {
            id: nextId,
            description: proposalData.description,
            recipient: proposalData.recipient,
            amount: proposalData.amount,
            votesFor: 0,
            votesAgainst: 0,
            status: "Active",
            voters: []
        };

        return [
            ...previousProposals,
            newProposal
        ];
    });

    setActiveForm(null);
    setActionMessage("Proposal created successfully (simulation).");
};

  const handleDeposit = (amount) => {
    if (!canInteract) {
        setActionMessage("Connect your wallet to Sepolia first.");
        return;
    }

    const depositWei = ethToWei(amount);

    setTreasuryBalance(previousBalance => {
        const balanceWei = ethToWei(previousBalance);

        return weiToEth(balanceWei + depositWei);
    });

    setActiveForm(null);

    setActionMessage(
        `${amount} ETH deposited successfully (simulation).`
    );
};

  return (
    <div className="app">

      <header className="app-header">
        <div className="brand">
          <h1>MicroDAO</h1>
          <p>Decentralized Club Treasury Management</p>
        </div>

        <WalletConnect
          walletAddress={walletAddress}
          isCorrectNetwork={isCorrectNetwork}
          onConnect={connectWalletPressed}
        />
      </header>

      <p className="status-message">{status}</p>

      <main>
        <h2>DAO Dashboard</h2>

        <p className="demo-notice">
          Demo mode — treasury and proposals use simulated data.
        </p>

        <TreasuryDashboard
          treasuryBalance={treasuryBalance}
          activeProposalCount={activeProposalCount}
          memberCount={memberCount}
        />

        <div className="dashboard-actions">
          <button
            disabled={!canInteract}
            onClick={() =>
              setActiveForm(
                activeForm === "proposal"
                  ? null
                  : "proposal"
              )
            }
          >
            {activeForm === "proposal"
              ? "Cancel"
              : "+ Create Proposal"}
          </button>

          <button
            className="secondary-button"
            disabled={!canInteract}
            onClick={() =>
              setActiveForm(
                activeForm === "deposit"
                  ? null
                  : "deposit"
              )
            }
          >
            {activeForm === "deposit"
              ? "Cancel Deposit"
              : "Deposit ETH"}
          </button>
        </div>

        {actionMessage && (
    <div
        className="action-message"
        role="status"
    >
        <span>{actionMessage}</span>

        <button
            type="button"
            className="dismiss-message"
            onClick={() => setActionMessage("")}
        >
            ×
        </button>
    </div>
)}

        {activeForm === "proposal" && (
          <CreateProposal
            canInteract={canInteract}
            onCreateProposal={handleCreateProposal}
          />
        )}

        {activeForm === "deposit" && (
          <DepositForm
            canInteract={canInteract}
            onDeposit={handleDeposit}
          />
        )}

        <ProposalList
          proposals={displayProposals}
          canInteract={canInteract}
          onVote={handleVote}
          onExecute={handleExecute}
        />
      </main>

      <main>
        <h2>DAO Dashboard</h2>

        <TreasuryDashboard
          treasuryBalance={treasuryBalance}
          activeProposalCount={activeProposalCount}
          memberCount={memberCount}
        />

        <ProposalList
          proposals={proposals}
          canInteract={canInteract}
          onVote={handleVote}
          onExecute={handleExecute}
        />
      </main>

    </div>
  );


}

export default App;