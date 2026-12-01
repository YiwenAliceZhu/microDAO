import { NETWORK_NAME } from '../util/network';

function WalletConnect({
    walletAddress,
    isCorrectNetwork,
    onConnect
}) {
    return (
        <div className="wallet-connect">

            {walletAddress && (
                <span
                    className={
                        isCorrectNetwork
                            ? "network-correct"
                            : "network-wrong"
                    }
                >
                    {isCorrectNetwork
                        ? NETWORK_NAME
                        : "Wrong Network"}
                </span>
            )}

            <button onClick={onConnect}>
                {walletAddress
                    ? `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`
                    : "Connect Wallet"}
            </button>

        </div>
    );
}

export default WalletConnect;