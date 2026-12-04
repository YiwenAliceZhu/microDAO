import { useState } from 'react';
import { NETWORK_NAME } from '../util/network';

function CreateProposal({
    canInteract,
    onCreateProposal
}) {
    const [description, setDescription] = useState("");
    const [recipient, setRecipient] = useState("");
    const [amount, setAmount] = useState("");
    const [error, setError] = useState("");

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!canInteract) {
            setError(`Connect a member wallet on ${NETWORK_NAME} first.`);
            return;
        }

        if (!description.trim()) {
            setError("Please enter a description.");
            return;
        }

        // checks if string has format of Ethereum address
        if (!/^0x[0-9a-fA-F]{40}$/.test(recipient.trim())) {
            setError("Please enter a valid Ethereum address.");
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

        onCreateProposal({
            description: description.trim(),
            recipient: recipient.trim(),
            amount: amount
        });
    };

    return (
        <form
            className="dao-form"
            onSubmit={handleSubmit}
        >
            <h3>Create Spending Proposal</h3>

            <div className="form-group">
                <label htmlFor="description">
                    Description
                </label>

                <textarea
                    id="description"
                    value={description}
                    onChange={(event) =>
                        setDescription(event.target.value)
                    }
                    placeholder="What is the funding for?"
                    rows={3}
                />
            </div>

            <div className="form-group">
                <label htmlFor="recipient">
                    Recipient Wallet Address
                </label>

                <input
                    id="recipient"
                    type="text"
                    value={recipient}
                    onChange={(event) =>
                        setRecipient(event.target.value)
                    }
                    placeholder="0x..."
                />
            </div>

            <div className="form-group">
                <label htmlFor="proposal-amount">
                    Requested Amount (ETH)
                </label>

                <input
                    id="proposal-amount"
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
                Submit Proposal
            </button>
        </form>
    );
}

export default CreateProposal;