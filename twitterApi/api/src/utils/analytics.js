const SEARCH_ENGINES = [
  'google', 'bing', 'duckduckgo', 'yahoo', 'yandex', 'baidu', 'ecosia',
];

const SOCIAL_DOMAINS = [
  'twitter.com', 'x.com', 't.co',
  'facebook.com', 'fb.com', 'fb.me',
  'reddit.com', 'old.reddit.com',
  'linkedin.com', 'lnkd.in',
  'telegram.org', 't.me',
  'youtube.com', 'youtu.be',
  'instagram.com',
  'tiktok.com',
  'discord.com', 'discord.gg',
];

const EMAIL_DOMAINS = [
  'mail.google.com', 'outlook.live.com', 'mail.yahoo.com',
];

/**
 * Classify traffic source from referrer URL and UTM parameters.
 */
function classifySource(referrer, utmParams = {}) {
  // UTM params take priority
  if (utmParams.utm_source) {
    let source = 'referral';
    const src = utmParams.utm_source.toLowerCase();
    const med = (utmParams.utm_medium || '').toLowerCase();

    if (SOCIAL_DOMAINS.some(d => src.includes(d.split('.')[0]))) source = 'social';
    else if (SEARCH_ENGINES.some(e => src.includes(e))) source = 'organic';
    else if (med === 'email' || med === 'newsletter') source = 'email';
    else if (['cpc', 'ppc', 'paid', 'ad', 'ads', 'banner'].includes(med)) source = 'paid';
    else source = 'referral';

    return {
      source,
      medium: utmParams.utm_medium || '',
      campaign: utmParams.utm_campaign || '',
      domain: utmParams.utm_source,
    };
  }

  // No referrer = direct
  if (!referrer) {
    return { source: 'direct', medium: '', campaign: '', domain: '' };
  }

  let domain;
  try {
    domain = new URL(referrer).hostname.replace(/^www\./, '');
  } catch {
    return { source: 'direct', medium: '', campaign: '', domain: '' };
  }

  // Self-referral
  if (domain === 'sentinel-ct.fun' || domain === 'localhost') {
    return { source: 'direct', medium: '', campaign: '', domain };
  }

  // Search engines
  if (SEARCH_ENGINES.some(e => domain.includes(e))) {
    return { source: 'organic', medium: 'search', campaign: '', domain };
  }

  // Social networks
  if (SOCIAL_DOMAINS.some(d => domain.includes(d.replace(/^www\./, '')))) {
    return { source: 'social', medium: 'social', campaign: '', domain };
  }

  // Email
  if (EMAIL_DOMAINS.some(d => domain.includes(d))) {
    return { source: 'email', medium: 'email', campaign: '', domain };
  }

  return { source: 'referral', medium: 'referral', campaign: '', domain };
}

/**
 * Parse User-Agent string into device, browser, and OS.
 * Regex-based, no external dependencies.
 */
function parseUserAgent(ua) {
  if (!ua) return { device: 'desktop', browser: 'Unknown', os: 'Unknown' };

  // Device
  let device = 'desktop';
  if (/tablet|ipad|playbook|silk/i.test(ua)) device = 'tablet';
  else if (/mobile|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|iemobile/i.test(ua)) device = 'mobile';

  // Browser
  let browser = 'Unknown';
  if (/edg(e|a|ios)?\/\d/i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/crios|chrome/i.test(ua) && !/edg/i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome|crios|chromium/i.test(ua)) browser = 'Safari';
  else if (/msie|trident/i.test(ua)) browser = 'IE';

  // OS
  let os = 'Unknown';
  if (/windows/i.test(ua)) os = 'Windows';
  else if (/macintosh|mac os/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua) && !/android/i.test(ua)) os = 'Linux';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/cros/i.test(ua)) os = 'ChromeOS';

  return { device, browser, os };
}

/**
 * Detect common bots by User-Agent.
 */
function isBot(ua) {
  if (!ua) return true;
  return /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|bingpreview|linkedinbot|twitterbot|whatsapp|telegram|headlesschrome|puppeteer|phantomjs|wget|curl|python-requests|go-http|axios|node-fetch|httpclient/i.test(ua);
}

module.exports = { classifySource, parseUserAgent, isBot };
