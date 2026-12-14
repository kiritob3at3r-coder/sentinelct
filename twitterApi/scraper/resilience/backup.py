"""Automated backup — mongodump every 6 hours, keep 7 days."""
import asyncio
import logging
import shutil
from datetime import datetime, timedelta
from pathlib import Path

logger = logging.getLogger("scraper.resilience.backup")

BACKUP_DIR = Path("/home/arisedev/twitterApi/backups")
BACKUP_INTERVAL = 21600
RETENTION_DAYS = 7
BACKUP_COLLECTIONS = ["twitter_accounts", "twitter_lists", "monitor_accounts", "api_keys", "usage_logs"]


class BackupManager:
    def __init__(self, accounts_file: str = None):
        self.accounts_file = accounts_file
        self._running = False

    async def start(self):
        self._running = True
        BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        logger.info("Backup manager started (interval=%ds)", BACKUP_INTERVAL)
        while self._running:
            try:
                await asyncio.sleep(BACKUP_INTERVAL)
                if not self._running:
                    break
                await self.run_backup()
                self._cleanup_old_backups()
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Backup error: {e}")
                await asyncio.sleep(300)

    async def stop(self):
        self._running = False

    async def run_backup(self):
        timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
        backup_path = BACKUP_DIR / f"mongo_{timestamp}"
        backup_path.mkdir(parents=True, exist_ok=True)

        collections_arg = " ".join(f"--collection={c}" for c in BACKUP_COLLECTIONS)
        cmd = (
            f"mongodump --uri='mongodb://localhost:27017/twitterapi' "
            f"--db=twitterapi {collections_arg} --out='{backup_path}'"
        )

        proc = await asyncio.create_subprocess_shell(
            cmd, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        if proc.returncode == 0:
            logger.info(f"Backup completed: {backup_path}")
        else:
            logger.error(f"Backup failed (exit {proc.returncode}): {stderr.decode()[:200]}")

        if self.accounts_file:
            src = Path(self.accounts_file)
            if src.exists():
                dest = BACKUP_DIR / f"accounts_{timestamp}.json"
                shutil.copy2(src, dest)
                logger.info(f"Accounts backup: {dest}")

    def _cleanup_old_backups(self):
        if not BACKUP_DIR.exists():
            return
        cutoff = datetime.utcnow() - timedelta(days=RETENTION_DAYS)
        removed = 0
        for item in BACKUP_DIR.iterdir():
            try:
                parts = item.stem.split("_")
                if len(parts) >= 2 and len(parts[1]) == 8:
                    item_date = datetime.strptime(parts[1], "%Y%m%d")
                    if item_date < cutoff:
                        if item.is_dir():
                            shutil.rmtree(item)
                        else:
                            item.unlink()
                        removed += 1
            except (ValueError, IndexError):
                continue
        if removed:
            logger.info(f"Cleaned up {removed} old backups")
