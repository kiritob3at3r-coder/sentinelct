export const tg = window.Telegram?.WebApp;

export function initTelegram() {
  if (tg) {
    tg.ready();
    tg.expand();
    // Force our cyberpunk dark theme regardless of Telegram theme
    tg.setHeaderColor('#050a14');
    tg.setBackgroundColor('#050a14');
  }
}
