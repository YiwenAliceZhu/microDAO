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
            chainId?.toLowerCase() === CHAIN_ID_HEX.toLowerCase();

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

// request MetaMask to switch (or add, if missing) the target network
export const switchNetwork = async () => {
    if (!window.ethereum) {
        return {
            address: "",
            isCorrectNetwork: false,
            status: "Please install MetaMask."
        };
    }

    try {
        await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: CHAIN_ID_HEX }]
        });
    } catch (error) {
        const rpcUrl = import.meta.env.VITE_ALCHEMY_URL;
        if (error?.code === 4902 && rpcUrl) {
            try {
                await window.ethereum.request({
                    method: "wallet_addEthereumChain",
                    params: [{
                        chainId: CHAIN_ID_HEX,
                        chainName: NETWORK_NAME,
                        rpcUrls: [rpcUrl],
                        nativeCurrency: {
                            name: "ETH",
                            symbol: "ETH",
                            decimals: 18
                        }
                    }]
                });
            } catch (addError) {
                const current = await getWalletInfo("eth_accounts");
                return {
                    ...current,
                    status: addError.message
                };
            }
        } else {
            const current = await getWalletInfo("eth_accounts");
            return {
                ...current,
                status: error.message
            };
        }
    }

    return getWalletInfo("eth_accounts");
};

// request wallet connect authorization (and prompt network switch if needed)
export const connectWallet = async () => {
    const info = await getWalletInfo("eth_requestAccounts");
    if (info.address && !info.isCorrectNetwork) {
        return switchNetwork();
    }
    return info;
};

// check existing authorization
export const getCurrentWalletConnected = async () => {
    return getWalletInfo("eth_accounts");
};
