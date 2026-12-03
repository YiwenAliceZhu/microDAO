import { NETWORK_NAME } from '../util/network';

function WalletConnect({
    walletAddress,
    isCorrectNetwork,
    onConnect,
    onSwitchNetwork
}) {
    return (
        <div className="wallet-connect">

            {walletAddress && (
                isCorrectNetwork ? (
                    <span className="network-correct">
                        {NETWORK_NAME}
                    </span>
                ) : (
                    <button
                        type="button"
                        className="network-wrong"
                        onClick={onSwitchNetwork}
                    >
                        Switch to {NETWORK_NAME}
                    </button>
                )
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
