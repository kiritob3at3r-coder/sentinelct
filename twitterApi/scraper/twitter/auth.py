"""Cookie/session management and encryption for Twitter accounts."""
import hashlib
import os
import random
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives import padding
from cryptography.hazmat.backends import default_backend

from config import ENCRYPTION_KEY, ENCRYPTION_IV

# Each account gets one of these assigned permanently for consistent identity
BROWSER_PROFILES = [
    {
        "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "secChUa": '"Chromium";v="131", "Not_A Brand";v="24"',
        "acceptLang": "en-US,en;q=0.9",
    },
    {
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "secChUa": '"Chromium";v="131", "Not_A Brand";v="24"',
        "acceptLang": "en-US,en;q=0.9",
    },
    {
        "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        "secChUa": '"Chromium";v="130", "Not_A Brand";v="24"',
        "acceptLang": "en-GB,en;q=0.9",
    },
    {
        "userAgent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "secChUa": '"Chromium";v="131", "Not_A Brand";v="24"',
        "acceptLang": "en-US,en;q=0.9",
    },
    {
        "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
        "secChUa": "",
        "acceptLang": "en-US,en;q=0.9",
    },
]


def assign_browser_profile() -> dict:
    """Randomly assign a browser profile for a new account."""
    return random.choice(BROWSER_PROFILES)


def _get_key_iv():
    key = bytes.fromhex(ENCRYPTION_KEY)[:32]
    iv = bytes.fromhex(ENCRYPTION_IV)[:16]
    return key, iv


def encrypt_value(plaintext: str) -> str:
    """Encrypt a string with AES-256-CBC."""
    if not plaintext:
        return ""
    key, iv = _get_key_iv()
    padder = padding.PKCS7(128).padder()
    padded = padder.update(plaintext.encode()) + padder.finalize()
    cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
    encryptor = cipher.encryptor()
    ct = encryptor.update(padded) + encryptor.finalize()
    return ct.hex()


def decrypt_value(ciphertext_hex: str) -> str:
    """Decrypt an AES-256-CBC encrypted hex string."""
    if not ciphertext_hex:
        return ""
    key, iv = _get_key_iv()
    ct = bytes.fromhex(ciphertext_hex)
    cipher = Cipher(algorithms.AES(key), modes.CBC(iv), backend=default_backend())
    decryptor = cipher.decryptor()
    padded = decryptor.update(ct) + decryptor.finalize()
    unpadder = padding.PKCS7(128).unpadder()
    return (unpadder.update(padded) + unpadder.finalize()).decode()


def build_cookies(ct0: str, auth_token: str) -> str:
    """Build cookie header string from ct0 and auth_token."""
    return f"ct0={ct0}; auth_token={auth_token}"


DEFAULT_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)


def build_auth_headers(ct0: str, auth_token: str, bearer: str, browser_profile: dict = None) -> dict:
    """Build the full headers dict for a Twitter GraphQL request."""
    bp = browser_profile or {}
    headers = {
        "authorization": f"Bearer {bearer}",
        "cookie": build_cookies(ct0, auth_token),
        "x-csrf-token": ct0,
        "x-twitter-active-user": "yes",
        "x-twitter-auth-type": "OAuth2Session",
        "x-twitter-client-language": "en",
        "content-type": "application/json",
        "user-agent": bp.get("userAgent", DEFAULT_UA),
        "accept-language": bp.get("acceptLang", "en-US,en;q=0.9"),
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
    }
    sec_ch_ua = bp.get("secChUa", "")
    if sec_ch_ua:
        headers["sec-ch-ua"] = sec_ch_ua
    return headers
