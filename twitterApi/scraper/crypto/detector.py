"""Contract detection — EVM addresses, Solana base58, URL parsing."""
import re
import logging
from datetime import datetime
from urllib.parse import urlparse

logger = logging.getLogger("scraper.crypto.detector")

# EVM: exactly 40 hex chars after 0x
EVM_RE = re.compile(r'\b(0x[a-fA-F0-9]{40})\b')

# Solana: base58, 32-44 chars, no 0/O/I/l
SOL_RE = re.compile(r'\b([1-9A-HJ-NP-Za-km-z]{32,44})\b')

# Crypto keywords for OCR pre-filter
CRYPTO_KW_RE = re.compile(
    r'(?:\$[A-Za-z]|\b(?:token|contract|CA|launch|pump|buy|sell|dex|swap|LP|liquidity|pair|chain|deploy|mint|airdrop|presale)\b)',
    re.IGNORECASE,
)

# Common false positives for Solana regex
_SOL_EXCLUDE = {
    "https", "http", "twitter", "status", "photo", "video",
    "media", "tweet", "retweet", "follow", "like", "share",
    "click", "check", "link", "just", "this", "that", "with",
    "from", "have", "been", "will", "your", "they", "what",
    "about", "more", "some", "than", "them", "very", "when",
    "come", "make", "like", "time", "long", "look", "most",
    "only", "over", "such", "take", "than", "back", "year",
    "also", "into", "good", "could", "after", "first", "also",
    "being", "going", "their", "these", "those", "would",
    "which", "people", "right", "great", "think", "every",
    "really", "still", "never", "getting", "always",
}

# URL patterns for known crypto platforms
URL_PATTERNS = [
    # (host_contains, path_regex, chain_resolver)
    ("dexscreener.com", re.compile(r'/([a-z]+)/([a-zA-Z0-9]+)'), lambda m: (m.group(1), m.group(2))),
    ("gmgn.ai", re.compile(r'/(?:[a-z]+/)?token/([a-zA-Z0-9]+)'), lambda m: ("sol", m.group(1))),
    ("etherscan.io", re.compile(r'/token/(0x[a-fA-F0-9]{40})'), lambda m: ("eth", m.group(1))),
    ("bscscan.com", re.compile(r'/token/(0x[a-fA-F0-9]{40})'), lambda m: ("bsc", m.group(1))),
    ("solscan.io", re.compile(r'/token/([1-9A-HJ-NP-Za-km-z]{32,44})'), lambda m: ("sol", m.group(1))),
    ("basescan.org", re.compile(r'/token/(0x[a-fA-F0-9]{40})'), lambda m: ("base", m.group(1))),
    ("birdeye.so", re.compile(r'/token/([1-9A-HJ-NP-Za-km-z]{32,44})'), lambda m: ("sol", m.group(1))),
    ("pump.fun", re.compile(r'/([1-9A-HJ-NP-Za-km-z]{32,44})'), lambda m: ("sol", m.group(1))),
    ("defined.fi", re.compile(r'/([a-z]+)/token/([a-zA-Z0-9]+)'), lambda m: (m.group(1), m.group(2))),
    ("arbiscan.io", re.compile(r'/token/(0x[a-fA-F0-9]{40})'), lambda m: ("arb", m.group(1))),
]


def detect_contracts(tweet: dict) -> list[dict]:
    """Detect contract addresses in tweet text and URLs.

    Returns list of {address, chain, source, detectedAt}.
    """
    content = tweet.get("content", "")
    found = {}  # address_lower -> contract dict

    # Step 1: EVM addresses in text
    for match in EVM_RE.finditer(content):
        addr = match.group(1)
        key = addr.lower()
        if key not in found:
            found[key] = {
                "address": addr,
                "chain": "unknown",
                "source": "text",
                "detectedAt": datetime.utcnow(),
            }

    # Step 2: Solana addresses in text
    for match in SOL_RE.finditer(content):
        addr = match.group(1)
        if len(addr) < 35 and addr.lower() in _SOL_EXCLUDE:
            continue
        # Skip if it looks like a tweet ID (all digits)
        if addr.isdigit():
            continue
        if addr not in found:
            found[addr] = {
                "address": addr,
                "chain": "sol",
                "source": "text",
                "detectedAt": datetime.utcnow(),
            }

    # Step 3: URL-based detection
    urls = tweet.get("urls", [])
    for url_entry in urls:
        expanded = url_entry.get("expandedUrl", "") or url_entry.get("url", "")
        if not expanded:
            continue

        try:
            parsed = urlparse(expanded)
            host = parsed.hostname or ""

            for host_pattern, path_re, extractor in URL_PATTERNS:
                if host_pattern in host:
                    m = path_re.search(parsed.path)
                    if m:
                        chain, addr = extractor(m)
                        key = addr.lower() if addr.startswith("0x") else addr
                        if key not in found:
                            found[key] = {
                                "address": addr,
                                "chain": chain,
                                "source": "url",
                                "detectedAt": datetime.utcnow(),
                            }
                        elif found[key]["source"] != "url":
                            # URL source is more reliable, upgrade
                            found[key]["source"] = "url"
                            found[key]["chain"] = chain
                    break
        except Exception:
            continue

    return list(found.values())


def has_crypto_keywords(text: str) -> bool:
    """Check if text contains crypto-related keywords (for OCR pre-filter)."""
    return bool(CRYPTO_KW_RE.search(text or ""))
