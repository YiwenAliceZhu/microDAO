import { useState, useEffect } from 'react';
import {
    connectWallet,
    getCurrentWalletConnected
} from './util/wallet';

import './App.css';
import WalletConnect from './components/WalletConnect';

function App() {

    const [walletAddress, setWalletAddress] = useState("");
    const [isCorrectNetwork, setIsCorrectNetwork] = useState(false);
    const [status, setStatus] = useState("Checking wallet...");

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
            <p>Treasury and proposals coming soon.</p>
        </main>

    </div>
);

    
}

export default App;