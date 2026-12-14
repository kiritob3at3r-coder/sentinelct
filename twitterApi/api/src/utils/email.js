const nodemailer = require('nodemailer');
const config = require('../config');
const log = require('./logger');

let _transporter = null;

function getTransporter() {
  if (_transporter) return _transporter;
  if (!config.SMTP_USER || !config.SMTP_PASS) {
    log.warn('[Email] SMTP not configured — emails disabled');
    return null;
  }
  _transporter = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: false,
    auth: {
      user: config.SMTP_USER,
      pass: config.SMTP_PASS,
    },
  });
  return _transporter;
}

function siteUrl() {
  return 'https://sentinel-ct.fun';
}

// ── HTML primitives ──────────────────────────────────────────────

function wrapHtml(preheader, bodyContent) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<!--[if mso]><style>table,td{font-family:Arial,sans-serif;}</style><![endif]-->
<style>
  body,table,td{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;}
  a{color:#22d3ee;text-decoration:none;}
</style>
</head>
<body style="margin:0;padding:0;background-color:#0d1117;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<span style="display:none;font-size:1px;color:#0d1117;max-height:0;overflow:hidden;">${preheader}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0d1117;padding:40px 16px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#161b22;border:1px solid #30363d;border-radius:12px;overflow:hidden;">

<!-- Logo -->
<tr><td style="padding:28px 36px 20px;border-bottom:1px solid #21262d;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;">
<img src="${siteUrl()}/logo.svg" alt="SentinelCT" width="160" height="40" style="display:block;height:40px;width:auto;" />
</td>
</tr></table>
</td></tr>

<!-- Body -->
<tr><td style="padding:28px 36px 24px;">
${bodyContent}
</td></tr>

<!-- Footer -->
<tr><td style="padding:20px 36px;border-top:1px solid #21262d;background-color:#0d1117;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td>
<p style="margin:0 0 8px;font-size:11px;color:#6e7681;line-height:1.5;">
&copy; ${new Date().getFullYear()} SentinelCT &mdash; Real-Time Twitter/X Data API
</p>
<p style="margin:0 0 8px;font-size:11px;color:#6e7681;line-height:1.5;">
<a href="${siteUrl()}" style="color:#8b949e;">sentinel-ct.fun</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;
<a href="${siteUrl()}/docs" style="color:#8b949e;">API Docs</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;
<a href="${siteUrl()}/faq" style="color:#8b949e;">FAQ</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;
<a href="mailto:support.sentinelct@gmail.com" style="color:#8b949e;">Contact</a>
</p>
<p style="margin:0;font-size:11px;color:#6e7681;line-height:1.5;">
<a href="https://x.com/sentinel_ct" style="color:#8b949e;">Follow @sentinel_ct</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;
<a href="https://t.me/sentinelct" style="color:#8b949e;">Join Telegram Community</a>
</p>
</td></tr>
</table>
</td></tr>

</table>
</td></tr></table>
</body></html>`;
}

function h1(text) {
  return `<h1 style="margin:0 0 20px;font-size:22px;font-weight:700;color:#e6edf3;line-height:1.3;">${text}</h1>`;
}

function h2(text) {
  return `<h2 style="margin:24px 0 12px;font-size:15px;font-weight:600;color:#e6edf3;line-height:1.3;">${text}</h2>`;
}

function p(text, extra = '') {
  return `<p style="margin:0 0 16px;font-size:14px;color:#c9d1d9;line-height:1.65;${extra}">${text}</p>`;
}

function btn(text, href) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
<tr><td style="border-radius:8px;background-color:#22d3ee;" align="center">
<a href="${href}" target="_blank" style="display:inline-block;padding:13px 32px;font-size:14px;font-weight:600;color:#0d1117;text-decoration:none;border-radius:8px;">${text}</a>
</td></tr></table>`;
}

function divider() {
  return '<hr style="border:none;border-top:1px solid #21262d;margin:24px 0;">';
}

function infoRow(label, value, valueColor = '#e6edf3') {
  return `<tr>
<td style="padding:8px 0;font-size:13px;color:#8b949e;vertical-align:top;width:140px;">${label}</td>
<td style="padding:8px 0;font-size:13px;color:${valueColor};font-weight:500;">${value}</td>
</tr>`;
}

function infoTable(rows) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0d1117;border:1px solid #30363d;border-radius:8px;padding:4px 16px;margin:16px 0;">
${rows}
</table>`;
}

function smallNote(text) {
  return `<p style="margin:16px 0 0;font-size:12px;color:#6e7681;line-height:1.5;">${text}</p>`;
}

async function sendMail(to, subject, html) {
  const transport = getTransporter();
  if (!transport) return;

  try {
    await transport.sendMail({
      from: `"SentinelCT" <${config.FROM_EMAIL}>`,
      to,
      subject,
      html,
    });
    log.info('[Email] Sent', { to, subject });
  } catch (err) {
    log.error('[Email] Failed to send', { to, subject, error: err.message });
  }
}

// ── Email functions ──────────────────────────────────────────────

async function sendWelcomeEmail(user) {
  const html = wrapHtml(
    'Your SentinelCT account is ready — start building with real-time Twitter data.',
    `
    ${h1('Welcome to SentinelCT')}
    ${p(`Hi ${user.name},`)}
    ${p('Your account has been created and is ready to use. You have <strong style="color:#22d3ee;">10,000 free credits</strong> to explore the API.')}

    ${h2('Get started in 3 steps')}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
    <tr><td style="padding:6px 0;font-size:14px;color:#c9d1d9;line-height:1.6;">
    <span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#22d3ee;color:#0d1117;text-align:center;line-height:22px;font-size:11px;font-weight:700;margin-right:10px;">1</span>
    Copy your API key from the <a href="${siteUrl()}/dashboard/api-key" style="color:#22d3ee;">dashboard</a>
    </td></tr>
    <tr><td style="padding:6px 0;font-size:14px;color:#c9d1d9;line-height:1.6;">
    <span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#22d3ee;color:#0d1117;text-align:center;line-height:22px;font-size:11px;font-weight:700;margin-right:10px;">2</span>
    Read the <a href="${siteUrl()}/docs" style="color:#22d3ee;">API documentation</a>
    </td></tr>
    <tr><td style="padding:6px 0;font-size:14px;color:#c9d1d9;line-height:1.6;">
    <span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#22d3ee;color:#0d1117;text-align:center;line-height:22px;font-size:11px;font-weight:700;margin-right:10px;">3</span>
    Make your first request
    </td></tr>
    </table>

    <div style="background-color:#0d1117;border:1px solid #30363d;border-radius:8px;padding:14px 18px;margin:0 0 20px;">
    <code style="font-size:12px;color:#c9d1d9;line-height:1.6;word-break:break-all;">
    curl -H "X-API-Key: YOUR_KEY" ${siteUrl()}/v1/user/info?username=elonmusk
    </code>
    </div>

    ${btn('Open Dashboard', `${siteUrl()}/dashboard`)}
    ${smallNote('Need help? Visit our <a href="' + siteUrl() + '/faq" style="color:#8b949e;">FAQ</a> or <a href="' + siteUrl() + '/dashboard/support" style="color:#8b949e;">open a support ticket</a>.')}
  `);
  await sendMail(user.email, 'Welcome to SentinelCT — Your account is ready', html);
}

async function sendVerificationEmail(user, token) {
  const link = `${siteUrl()}/verify-email?token=${token}`;
  const html = wrapHtml(
    'Please verify your email address to secure your SentinelCT account.',
    `
    ${h1('Verify your email address')}
    ${p(`Hi ${user.name},`)}
    ${p('Please confirm your email address by clicking the button below. This helps us keep your account secure.')}
    ${btn('Verify Email Address', link)}
    ${divider()}
    ${p('If the button above doesn\'t work, copy and paste this link into your browser:', 'font-size:12px;color:#8b949e;')}
    <p style="margin:0 0 16px;font-size:11px;color:#6e7681;word-break:break-all;line-height:1.5;">${link}</p>
    ${smallNote('This link expires in 24 hours. If you didn\'t create a SentinelCT account, you can safely ignore this email.')}
  `);
  await sendMail(user.email, 'Verify your email — SentinelCT', html);
}

async function sendPasswordResetEmail(user, token) {
  const link = `${siteUrl()}/reset-password?token=${token}`;
  const html = wrapHtml(
    'You requested a password reset for your SentinelCT account.',
    `
    ${h1('Reset your password')}
    ${p(`Hi ${user.name},`)}
    ${p('We received a request to reset the password for your SentinelCT account. Click the button below to choose a new password.')}
    ${btn('Reset Password', link)}
    ${divider()}
    ${p('If the button above doesn\'t work, copy and paste this link into your browser:', 'font-size:12px;color:#8b949e;')}
    <p style="margin:0 0 16px;font-size:11px;color:#6e7681;word-break:break-all;line-height:1.5;">${link}</p>
    ${smallNote('This link expires in 1 hour. If you didn\'t request a password reset, no action is needed — your account is safe.')}
  `);
  await sendMail(user.email, 'Reset your password — SentinelCT', html);
}

async function sendPaymentConfirmation(user, payment) {
  const credits = (payment.creditsGranted || payment.credits || 0).toLocaleString();
  const amount = payment.receivedAmount || payment.expectedAmount || '0';
  const symbol = payment.tokenSymbol || '';
  const chain = (payment.chain || '').toUpperCase();
  const priceUsd = payment.priceUsd ? `$${payment.priceUsd}` : '—';

  let promoRow = '';
  if (payment.promoCode) {
    promoRow = infoRow('Promo Code', `${payment.promoCode} (${payment.discountPercent}% off)`, '#22d3ee');
  }

  const html = wrapHtml(
    `Payment confirmed — ${credits} credits added to your SentinelCT account.`,
    `
    ${h1('Payment Confirmed')}
    ${p(`Hi ${user.name},`)}
    ${p('Your payment has been received and processed. Credits have been added to your account and are available immediately.')}

    ${infoTable(
      infoRow('Status', '<span style="color:#3fb950;font-weight:600;">&#10003; Confirmed</span>') +
      infoRow('Amount Received', `${amount} ${symbol}`, '#22d3ee') +
      infoRow('Network', chain) +
      infoRow('Pack Value', priceUsd) +
      promoRow +
      infoRow('Credits Added', credits, '#3fb950')
    )}

    ${btn('View Dashboard', `${siteUrl()}/dashboard`)}
    ${smallNote('This is your receipt. If you have any questions about this transaction, <a href="' + siteUrl() + '/dashboard/support" style="color:#8b949e;">open a support ticket</a>.')}
  `);
  await sendMail(user.email, `Payment confirmed — ${credits} credits added — SentinelCT`, html);
}

async function sendTicketReplyNotification(user, ticket, replyMessage) {
  const preview = replyMessage.length > 300 ? replyMessage.slice(0, 300) + '...' : replyMessage;
  const html = wrapHtml(
    `Our team replied to your support ticket ${ticket.ticketId}.`,
    `
    ${h1('New reply on your ticket')}
    ${p(`Hi ${user.name},`)}
    ${p(`Our support team has responded to your ticket <strong style="color:#22d3ee;">${ticket.ticketId}</strong> — <em>${ticket.subject}</em>.`)}

    <div style="background-color:#0d1117;border:1px solid #30363d;border-radius:8px;padding:16px 20px;margin:20px 0;">
    <p style="margin:0 0 8px;font-size:11px;font-weight:600;color:#8b949e;text-transform:uppercase;letter-spacing:0.5px;">Support Team</p>
    <p style="margin:0;font-size:14px;color:#c9d1d9;line-height:1.65;white-space:pre-wrap;">${preview.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>
    </div>

    ${btn('View Full Conversation', `${siteUrl()}/dashboard/support`)}
    ${smallNote('You can reply directly from your dashboard. Please do not reply to this email.')}
  `);
  await sendMail(user.email, `Re: ${ticket.subject} — SentinelCT Support`, html);
}

module.exports = {
  sendWelcomeEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPaymentConfirmation,
  sendTicketReplyNotification,
};
