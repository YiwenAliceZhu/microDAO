import { getMockProposalStatus } from './util/proposal';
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
  mockProposals,
  mockVotingDuration
} from './data/mockData';

import TreasuryDashboard from './components/TreasuryDashboard';
import ProposalList from './components/ProposalList';

import CreateProposal from './components/CreateProposal';
import DepositForm from './components/DepositForm';

import { ethToWei, weiToEth } from './util/amount';

function App() {

  const [walletAddress, setWalletAddress] = useState("");
  const [isCorrectNetwork, setIsCorrectNetwork] = useState(false);
  const [status, setStatus] = useState("Checking wallet...");

  const [treasuryBalance, setTreasuryBalance] =
    useState(mockTreasuryBalance);

  const [proposals, setProposals] =
    useState(mockProposals);

  // const [memberCount, setMemberCount] =
  //   useState(mockMemberCount);
  const memberCount = mockMemberCount;
  const requiredApprovals = Math.floor(memberCount / 2) + 1;

  const [activeForm, setActiveForm] = useState(null);

  const [actionMessage, setActionMessage] = useState("");

  const [currentTime, setCurrentTime] = useState(
    () => Math.floor(Date.now() / 1000)
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Math.floor(Date.now() / 1000));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const displayProposals = proposals.map(proposal => ({
    ...proposal,

    status: getMockProposalStatus(
      proposal,
      requiredApprovals,
      currentTime
    ),

    hasVoted: proposal.voters.includes(
      walletAddress.toLowerCase()
    )
  }));

  const activeProposalCount = displayProposals.filter(
    proposal => proposal.status === "Active"
  ).length;

  // Temporary membership assumption for demo mode.
  // Replace with on-chain membership verification.
  const isMember = Boolean(walletAddress);

  const canInteract = Boolean(walletAddress) && isCorrectNetwork;

  const canParticipate = canInteract && isMember;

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
    if (!canParticipate) {
      setActionMessage(
        "You must be a DAO member connected to the correct network."
      );
      return;
    }

    const voter = walletAddress.toLowerCase();

    const proposal = proposals.find(
      item => item.id === proposalId
    );

    const now = Math.floor(Date.now() / 1000);

    if (
      !proposal ||
      getMockProposalStatus(
        proposal, requiredApprovals, now
      ) !== "Active"
    ) {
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
          getMockProposalStatus(
            item, requiredApprovals, now
          ) !== "Active" ||
          item.voters.includes(voter)
        ) {
          return item;
        }

        return {
          ...item,
          votesFor: item.votesFor + (support ? 1 : 0),
          votesAgainst: item.votesAgainst + (support ? 0 : 1),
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

    if (
      getMockProposalStatus(
        proposal,
        requiredApprovals,
        Math.floor(Date.now() / 1000)
      ) !== "Approved"
    ) {
      setActionMessage(
        "Only approved proposals can be executed."
      );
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
    if (!canParticipate) {
      setActionMessage(
        "You must be a DAO member connected to the correct network."
      );
      return;
    }

    setProposals(previousProposals => {
      const nextId = previousProposals.reduce(
        (maxId, proposal) =>
          Math.max(maxId, proposal.id),
        -1
      ) + 1;

      const newProposal = {
        id: nextId,
        description: proposalData.description,
        recipient: proposalData.recipient,
        amount: proposalData.amount,
        votesFor: 0,
        votesAgainst: 0,
        status: "Active",
        deadline: Math.floor(Date.now() / 1000)
          + mockVotingDuration,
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
    if (!canParticipate) {
      setActionMessage(
        "You must be a DAO member connected to the correct network."
      );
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

      {walletAddress && isCorrectNetwork && (
        <p className="membership-status">
          {isMember
            ? "DAO Member (Demo)"
            : "Not a registered DAO member"}
        </p>
      )}

      <main>
        <h2>DAO Dashboard</h2>

        <p className="demo-notice">
          Demo mode — treasury and proposals use simulated data.
        </p>

        <TreasuryDashboard
          treasuryBalance={treasuryBalance}
          activeProposalCount={activeProposalCount}
          memberCount={memberCount}
          requiredApprovals={requiredApprovals}
        />

        <div className="dashboard-actions">
          <button
            disabled={!canParticipate}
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
            disabled={!canParticipate}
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
            canInteract={canParticipate}
            onCreateProposal={handleCreateProposal}
          />
        )}

        {activeForm === "deposit" && (
          <DepositForm
            canInteract={canParticipate}
            onDeposit={handleDeposit}
          />
        )}

        <ProposalList
          proposals={displayProposals}
          canInteract={canInteract}
          canParticipate={canParticipate}
          requiredApprovals={requiredApprovals}
          currentTime={currentTime}
          onVote={handleVote}
          onExecute={handleExecute}
        />
      </main>

    </div>
  );


}

export default App;