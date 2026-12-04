import { useState } from 'react';
import { NETWORK_NAME } from '../util/network';

function DepositForm({
    canInteract,
    onDeposit
}) {
    const [amount, setAmount] = useState("");
    const [error, setError] = useState("");

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!canInteract) {
            setError(`Connect a member wallet on ${NETWORK_NAME} first.`);
            return;
        }

        if (
            !/^\d+(\.\d{1,18})?$/.test(amount) ||
            Number(amount) <= 0
        ) {
            setError("Please enter a valid positive ETH amount.");
            return;
        }

        setError("");
        onDeposit(amount);
    };

    return (
        <form
            className="dao-form"
            onSubmit={handleSubmit}
        >
            <h3>Deposit ETH</h3>

            <p className="form-description">
                Contribute test ETH to the DAO treasury.
            </p>

            <div className="form-group">
                <label htmlFor="deposit-amount">
                    Amount (ETH)
                </label>

                <input
                    id="deposit-amount"
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    onChange={(event) =>
                        setAmount(event.target.value)
                    }
                    placeholder="0.01"
                />
            </div>

            {error && (
                <p className="form-error">{error}</p>
            )}

            <button
                type="submit"
                disabled={!canInteract}
            >
                Deposit ETH
            </button>
        </form>
    );
}

export default DepositForm;