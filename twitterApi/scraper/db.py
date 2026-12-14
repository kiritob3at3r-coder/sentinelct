"""MongoDB connection and helpers for the scraper service."""
import logging
from motor.motor_asyncio import AsyncIOMotorClient

from config import MONGODB_URI

logger = logging.getLogger("scraper.db")

_client = None
_db = None


async def get_db():
    """Get the MongoDB database instance."""
    global _client, _db
    if _db is None:
        _client = AsyncIOMotorClient(MONGODB_URI)
        _db = _client.get_default_database()
        logger.info("Connected to MongoDB")
    return _db


async def close_db():
    """Close MongoDB connection."""
    global _client, _db
    if _client:
        _client.close()
        _client = None
        _db = None
        logger.info("Closed MongoDB connection")
