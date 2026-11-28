const WEI_PER_ETH = 10n ** 18n;

export const ethToWei = (amount) => {
    if (!/^\d+(\.\d{1,18})?$/.test(amount)) {
        throw new Error("Invalid ETH amount.");
    }

    const [whole, fraction = ""] = amount.split(".");

    return (
        BigInt(whole) * WEI_PER_ETH +
        BigInt(fraction.padEnd(18, "0"))
    );
};

export const weiToEth = (wei) => {
    const whole = wei / WEI_PER_ETH;

    const fraction = (wei % WEI_PER_ETH)
        .toString()
        .padStart(18, "0")
        .replace(/0+$/, "");

    return fraction
        ? `${whole}.${fraction}`
        : whole.toString();
};