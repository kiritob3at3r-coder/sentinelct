"""OCR processing — extract text from tweet images to find contract addresses."""
import asyncio
import logging
from io import BytesIO

import httpx

from crypto.detector import detect_contracts

logger = logging.getLogger("scraper.crypto.ocr")

# Try importing pytesseract/Pillow — graceful if not available
try:
    import pytesseract
    from PIL import Image
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False
    logger.warning("pytesseract/Pillow not installed — OCR disabled")


class OcrProcessor:
    """Download tweet images and run OCR to find contract addresses."""

    def __init__(self, proxy: str = None):
        self.proxy = proxy
        self._client: httpx.AsyncClient | None = None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=10, proxy=self.proxy)
        return self._client

    async def close(self):
        if self._client:
            await self._client.aclose()
            self._client = None

    async def extract_text_from_url(self, image_url: str) -> str | None:
        """Download image and run OCR. Returns extracted text or None."""
        if not OCR_AVAILABLE:
            return None

        try:
            client = await self._get_client()
            resp = await client.get(image_url)
            if resp.status_code != 200:
                return None

            image_data = BytesIO(resp.content)

            # Run OCR in thread pool with timeout
            text = await asyncio.wait_for(
                asyncio.to_thread(self._run_ocr, image_data),
                timeout=5.0,
            )
            return text
        except asyncio.TimeoutError:
            logger.warning(f"OCR timeout for {image_url}")
            return None
        except Exception as e:
            logger.error(f"OCR failed for {image_url}: {e}")
            return None

    @staticmethod
    def _run_ocr(image_data: BytesIO) -> str:
        """Run Tesseract OCR on image data (blocking)."""
        img = Image.open(image_data)
        return pytesseract.image_to_string(img)

    async def find_contracts_in_image(self, image_url: str) -> tuple[list[dict], str | None]:
        """Extract contracts from an image. Returns (contracts, raw_text)."""
        text = await self.extract_text_from_url(image_url)
        if not text or len(text.strip()) < 10:
            return [], text

        # Use detector on OCR text
        fake_tweet = {"content": text, "urls": []}
        contracts = detect_contracts(fake_tweet)

        # Mark source as OCR
        for c in contracts:
            c["source"] = "ocr"

        return contracts, text
