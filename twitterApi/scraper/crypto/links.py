"""Generate links for contract addresses — dexscreener, explorer, gmgn, birdeye."""


CHAIN_ALIASES = {
    "ethereum": "eth", "solana": "sol", "arbitrum": "arb",
    "bsc": "bsc", "base": "base", "polygon": "polygon",
}

EXPLORERS = {
    "eth": "https://etherscan.io/token/",
    "bsc": "https://bscscan.com/token/",
    "base": "https://basescan.org/token/",
    "sol": "https://solscan.io/token/",
    "arb": "https://arbiscan.io/token/",
    "polygon": "https://polygonscan.com/token/",
}

DEXSCREENER_CHAINS = {
    "eth": "ethereum", "bsc": "bsc", "base": "base",
    "sol": "solana", "arb": "arbitrum", "polygon": "polygon",
}


def generate_links(address: str, chain: str) -> dict:
    """Generate links for a contract address based on chain."""
    chain_normalized = CHAIN_ALIASES.get(chain, chain)
    links = {}

    # DexScreener
    dex_chain = DEXSCREENER_CHAINS.get(chain_normalized, chain_normalized)
    links["dexscreener"] = f"https://dexscreener.com/{dex_chain}/{address}"

    # Block explorer
    explorer_base = EXPLORERS.get(chain_normalized)
    if explorer_base:
        links["explorer"] = f"{explorer_base}{address}"

    # Solana-specific
    if chain_normalized == "sol":
        links["gmgn"] = f"https://gmgn.ai/sol/token/{address}"
        links["birdeye"] = f"https://birdeye.so/token/{address}"

    return links
