#!/usr/bin/env node
/**
 * Generate the default OG image (1200x630) for social sharing.
 * Uses sharp to composite an SVG onto a dark background.
 */
const sharp = require('../api/node_modules/sharp');
const path = require('path');

const WIDTH = 1200;
const HEIGHT = 630;

// SVG with dark background, logo-style graphics, and tagline
const svg = `
<svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0d1117"/>
      <stop offset="100%" stop-color="#161b22"/>
    </linearGradient>
    <linearGradient id="cyan" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#67e8f9"/>
      <stop offset="50%" stop-color="#22d3ee"/>
      <stop offset="100%" stop-color="#0891b2"/>
    </linearGradient>
    <linearGradient id="cyanFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>
    </linearGradient>
    <filter id="glow">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="softGlow">
      <feGaussianBlur stdDeviation="20" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <!-- Background -->
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>

  <!-- Subtle grid pattern -->
  <g opacity="0.03">
    ${Array.from({ length: 25 }, (_, i) => `<line x1="${i * 50}" y1="0" x2="${i * 50}" y2="${HEIGHT}" stroke="#22d3ee" stroke-width="1"/>`).join('\n    ')}
    ${Array.from({ length: 13 }, (_, i) => `<line x1="0" y1="${i * 50}" x2="${WIDTH}" y2="${i * 50}" stroke="#22d3ee" stroke-width="1"/>`).join('\n    ')}
  </g>

  <!-- Large ambient glow behind logo -->
  <circle cx="600" cy="260" r="120" fill="#22d3ee" opacity="0.06" filter="url(#softGlow)"/>

  <!-- Sentinel logo symbol - concentric arcs -->
  <g transform="translate(600, 250)" filter="url(#glow)">
    <!-- Outer ring -->
    <circle cx="0" cy="0" r="70" fill="none" stroke="url(#cyan)" stroke-width="2.5" stroke-dasharray="110 330" transform="rotate(-30)"/>
    <!-- Middle ring -->
    <circle cx="0" cy="0" r="52" fill="none" stroke="url(#cyan)" stroke-width="2" stroke-dasharray="82 246" transform="rotate(60)"/>
    <!-- Inner ring -->
    <circle cx="0" cy="0" r="35" fill="none" stroke="url(#cyan)" stroke-width="1.5" stroke-dasharray="55 165" transform="rotate(-60)"/>
    <!-- Center sphere -->
    <circle cx="0" cy="0" r="14" fill="#22d3ee" opacity="0.9"/>
    <circle cx="0" cy="0" r="8" fill="#67e8f9"/>
    <circle cx="-2" cy="-3" r="3" fill="white" opacity="0.7"/>
  </g>

  <!-- Brand name -->
  <text x="600" y="370" text-anchor="middle" font-family="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="700" font-size="52" fill="#e6edf3" letter-spacing="-1">
    Sentinel<tspan fill="#22d3ee">CT</tspan>
  </text>

  <!-- Tagline -->
  <text x="600" y="415" text-anchor="middle" font-family="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="400" font-size="20" fill="#8b949e">
    Real-Time Twitter/X Data API
  </text>
  <text x="600" y="445" text-anchor="middle" font-family="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-weight="400" font-size="20" fill="#22d3ee" opacity="0.8">
    Crypto Intelligence Built In
  </text>

  <!-- Bottom accent line -->
  <rect x="400" y="480" width="400" height="2" rx="1" fill="url(#cyan)" opacity="0.3"/>

  <!-- Feature pills -->
  <g font-family="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="13" font-weight="500">
    <g transform="translate(240, 520)">
      <rect x="0" y="0" width="140" height="30" rx="15" fill="#22d3ee" opacity="0.08" stroke="#22d3ee" stroke-opacity="0.2" stroke-width="1"/>
      <text x="70" y="20" text-anchor="middle" fill="#22d3ee" opacity="0.9">Real-Time Stream</text>
    </g>
    <g transform="translate(400, 520)">
      <rect x="0" y="0" width="160" height="30" rx="15" fill="#22d3ee" opacity="0.08" stroke="#22d3ee" stroke-opacity="0.2" stroke-width="1"/>
      <text x="80" y="20" text-anchor="middle" fill="#22d3ee" opacity="0.9">Contract Detection</text>
    </g>
    <g transform="translate(580, 520)">
      <rect x="0" y="0" width="150" height="30" rx="15" fill="#22d3ee" opacity="0.08" stroke="#22d3ee" stroke-opacity="0.2" stroke-width="1"/>
      <text x="75" y="20" text-anchor="middle" fill="#22d3ee" opacity="0.9">Advanced Search</text>
    </g>
    <g transform="translate(750, 520)">
      <rect x="0" y="0" width="170" height="30" rx="15" fill="#22d3ee" opacity="0.08" stroke="#22d3ee" stroke-opacity="0.2" stroke-width="1"/>
      <text x="85" y="20" text-anchor="middle" fill="#22d3ee" opacity="0.9">Pay with Crypto</text>
    </g>
  </g>

  <!-- Top border accent -->
  <rect x="0" y="0" width="${WIDTH}" height="3" fill="url(#cyan)"/>
</svg>`;

async function main() {
  const outputPath = path.resolve(__dirname, '../frontend/public/og-default.png');

  await sharp(Buffer.from(svg))
    .png({ quality: 90 })
    .toFile(outputPath);

  console.log(`OG image generated: ${outputPath} (${WIDTH}x${HEIGHT})`);
}

main().catch(err => {
  console.error('Failed to generate OG image:', err);
  process.exit(1);
});
