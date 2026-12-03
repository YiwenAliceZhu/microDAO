
import { useState, useEffect, useRef } from 'react';

import {
  connectWallet,
  getCurrentWalletConnected,
  switchNetwork
} from './util/wallet';

import {
  getDashboardData,
  deposit,
  createProposal,
  vote,
  executeProposal,
  decodeDaoError
} from './util/interact';

import { NETWORK_NAME } from './util/network';

import './App.css';

import WalletConnect from './components/WalletConnect';
import TreasuryDashboard from './components/TreasuryDashboard';
import ProposalList from './components/ProposalList';
import CreateProposal from './components/CreateProposal';
import DepositForm from './components/DepositForm';

function App() {

  // ==========================================
  // 1. Wallet state
  // ==========================================

  const [walletAddress, setWalletAddress] = useState("");
  const [isCorrectNetwork, setIsCorrectNetwork] = useState(false);
  const [status, setStatus] = useState("Checking wallet...");

  // ==========================================
  // 2. Blockchain data
  // ==========================================

  const [dashboardData, setDashboardData] = useState(null);
  const [dataWallet, setDataWallet] = useState(null);
  const [dataVersion, setDataVersion] = useState(-1);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const [loadError, setLoadError] = useState("");

  const treasuryBalance =
    dashboardData?.treasuryBalance ?? "—";

  const proposals =
    dashboardData?.proposals ?? [];

  const memberCount =
    dashboardData?.memberCount ?? "—";

  const requiredApprovals =
    dashboardData?.requiredApprovals ?? "—";

  const activeProposalCount =
    dashboardData?.activeProposalCount ?? "—";

  const isCurrentData =
    dashboardData !== null &&
    dataWallet === walletAddress &&
    dataVersion === refreshVersion;

  const isMember =
    isCurrentData && dashboardData.isMember;

  // ==========================================
  // 3. UI and transaction state
  // ==========================================

  const [activeForm, setActiveForm] = useState(null);

  const [actionMessage, setActionMessage] = useState("");

  const [isTransacting, setIsTransacting] = useState(false);

  const [transactionHash, setTransactionHash] = useState("");

  // Prevent duplicate transaction submissions.
  const transactionLock = useRef(false);

  const [currentTime, setCurrentTime] = useState(
    () => Math.floor(Date.now() / 1000)
  );

  // ==========================================
  // 4. Permissions
  // ==========================================

  const canInteract =
    Boolean(walletAddress) &&
    isCorrectNetwork &&
    isCurrentData &&
    !loadError &&
    !isTransacting;

  const canParticipate =
    canInteract && isMember;

  // Do not display another account's voting records
  // when switching between MetaMask accounts.

  const displayProposals = proposals.map(proposal => ({
    ...proposal,
    hasVoted:
      dataWallet === walletAddress && proposal.hasVoted
  }));

  // ==========================================
  // 5. Countdown timer
  // ==========================================

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(
        Math.floor(Date.now() / 1000)
      );
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // ==========================================
  // 6. Wallet connection and listeners
  // ==========================================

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

    if (provider) {
      provider.on("accountsChanged", refreshWallet);
      provider.on("chainChanged", refreshWallet);
    }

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

  const switchNetworkPressed = async () => {
    const info = await switchNetwork();

    setWalletAddress(info.address);
    setIsCorrectNetwork(info.isCorrectNetwork);
    setStatus(info.status);
  };

  // ==========================================
  // 7. Load and refresh blockchain data
  // ==========================================

  useEffect(() => {

    let active = true;
    let loading = false;

    const loadDashboard = async () => {

      // Avoid overlapping RPC requests.
      if (loading) return;

      loading = true;

      try {
        const data = await getDashboardData(walletAddress);

        if (active) {
          setDashboardData(data);
          setDataWallet(walletAddress);
          setDataVersion(refreshVersion);
          setLoadError("");
        }

      } catch (error) {

        if (active) {
          setLoadError(decodeDaoError(error));
        }

      } finally {
        loading = false;
      }
    };

    // Load immediately.
    loadDashboard();

    // Refresh every 10 seconds.
    const timer = setInterval(loadDashboard, 10000);

    return () => {
      active = false;
      clearInterval(timer);
    };

  }, [walletAddress, isCorrectNetwork, refreshVersion]);

  // Request an immediate dashboard refresh.
  const refreshDashboard = () => {
    setRefreshVersion(previous => previous + 1);
  };

  // ==========================================
  // 8. Shared transaction handler
  // ==========================================

  const runTransaction = async (
    transactionFunction,
    successMessage,
    requiresMembership = true,
    closeForm = false
  ) => {

    if (transactionLock.current) {
      return;
    }

    const permitted = requiresMembership
      ? canParticipate
      : canInteract;

    if (!permitted) {
      setActionMessage(
        requiresMembership
          ? "DAO membership and the correct network are required."
          : "Connect your wallet to the correct network first."
      );

      return;
    }

    transactionLock.current = true;

    setIsTransacting(true);
    setTransactionHash("");

    setActionMessage(
      "Please confirm the transaction in MetaMask."
    );

    try {

      await transactionFunction((hash) => {

        setTransactionHash(hash);

        setActionMessage(
          "Transaction submitted. Waiting for blockchain confirmation..."
        );

      });

      setActionMessage(successMessage);

      if (closeForm) {
        setActiveForm(null);
      }

      // Fetch the new blockchain state.
      refreshDashboard();

    } catch (error) {

      setActionMessage(
        `Transaction failed: ${decodeDaoError(error)}`
      );

      // Refresh in case blockchain state has changed.
      refreshDashboard();

    } finally {

      transactionLock.current = false;

      setIsTransacting(false);

    }
  };

  // ==========================================
  // 9. DAO action handlers
  // ==========================================

  const handleDeposit = async (amount) => {

    await runTransaction(
      onSubmitted => deposit(
        amount,
        onSubmitted
      ),

      `${amount} ETH deposited successfully.`,

      true,
      true
    );
  };

  const handleCreateProposal = async (proposalData) => {

    await runTransaction(
      onSubmitted => createProposal(
        proposalData.recipient,
        proposalData.amount,
        proposalData.description,
        onSubmitted
      ),

      "Proposal created successfully.",

      true,
      true
    );
  };

  const handleVote = async (proposalId, support) => {

    await runTransaction(
      onSubmitted => vote(
        proposalId,
        support,
        onSubmitted
      ),

      `Vote ${support ? "For" : "Against"} recorded successfully.`
    );
  };

  const handleExecute = async (proposalId) => {

    await runTransaction(
      onSubmitted => executeProposal(
        proposalId,
        onSubmitted
      ),

      `Proposal #${proposalId} executed successfully.`,

      false
    );
  };

  // ==========================================
  // 10. Render website
  // ==========================================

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
          onSwitchNetwork={switchNetworkPressed}
        />

      </header>

      <p className="status-message">{status}</p>

      {walletAddress && isCorrectNetwork && (
        <p className="membership-status">

          {!isCurrentData || loadError
            ? "Membership not yet verified"
            : isMember
              ? "Registered DAO Member"
              : "Not a registered DAO member"}

        </p>
      )}

      <main>

        <h2>DAO Dashboard</h2>

        <p className="demo-notice">
          Blockchain network: {NETWORK_NAME}
        </p>

        {!dashboardData && !loadError && (
          <p role="status">
            Loading blockchain data...
          </p>
        )}

        {loadError && (
          <div className="action-message" role="alert">

            <span>
              Unable to load blockchain data: {loadError}
            </span>

            <button
              className="secondary-button"
              onClick={refreshDashboard}
            >
              Retry
            </button>

          </div>
        )}

        {dashboardData && loadError && (
          <p className="proposal-note">
            Displayed data may be outdated.
          </p>
        )}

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

          <button
            className="secondary-button"
            onClick={refreshDashboard}
            disabled={isTransacting}
          >
            Refresh
          </button>

        </div>

        {actionMessage && (
          <div
            className="action-message"
            role="status"
          >

            <div>

              <span>{actionMessage}</span>

              {transactionHash &&
                NETWORK_NAME === "Sepolia" && (
                  <p className="transaction-link">

                    <a
                      href={
                        `https://sepolia.etherscan.io/tx/${transactionHash}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View transaction on Etherscan
                    </a>

                  </p>
                )
              }

            </div>

            {!isTransacting && (
              <button
                type="button"
                className="dismiss-message"
                onClick={() => {
                  setActionMessage("");
                  setTransactionHash("");
                }}
              >
                ×
              </button>
            )}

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

        {dashboardData && (
          <ProposalList
            proposals={displayProposals}
            canInteract={canInteract}
            canParticipate={canParticipate}
            requiredApprovals={requiredApprovals}
            currentTime={currentTime}
            onVote={handleVote}
            onExecute={handleExecute}
          />
        )}

      </main>

    </div>
  );
}

export default App;
