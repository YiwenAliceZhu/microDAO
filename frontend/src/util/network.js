export const CHAIN_ID = Number(
    import.meta.env.VITE_CHAIN_ID || "11155111"
);

export const CHAIN_ID_HEX =
    "0x" + CHAIN_ID.toString(16);

export const NETWORK_NAME =
    import.meta.env.VITE_NETWORK_NAME || "Sepolia";

export const RPC_URL =
    import.meta.env.VITE_ALCHEMY_URL || "";
