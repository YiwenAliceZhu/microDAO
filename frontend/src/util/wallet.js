import {
    CHAIN_ID_HEX,
    NETWORK_NAME
} from './network';

// shared wallet checking logic
const getWalletInfo = async (method) => {
    if (!window.ethereum) {
        return {
            address: "",
            isCorrectNetwork: false,
            status: "Please install MetaMask."
        };
    }

    try {
        const accounts = await window.ethereum.request({
            method: method
        });

        const chainId = await window.ethereum.request({
            method: "eth_chainId"
        });

        const isCorrectNetwork =
            chainId === CHAIN_ID_HEX;

        let status;

        if (accounts.length === 0) {
            status = "Please connect your wallet.";
        } else if (!isCorrectNetwork) {
            status = `Please switch to ${NETWORK_NAME}.`;
        } else {
            status = "Wallet connected.";
        }

        return {
            address: accounts[0] || "",
            isCorrectNetwork,
            status
        };

    } catch (error) {
        return {
            address: "",
            isCorrectNetwork: false,
            status: error.message
        };
    }
};

// request wallet connect autorization
export const connectWallet = async () => {
    return getWalletInfo("eth_requestAccounts");
};

// check existing authorization
export const getCurrentWalletConnected = async () => {
    return getWalletInfo("eth_accounts");
};