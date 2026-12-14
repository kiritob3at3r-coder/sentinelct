import React from 'react';

export default function Logo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="50%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id="dc" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0891b2" />
        </linearGradient>
        <radialGradient id="ec" cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#22d3ee" />
        </radialGradient>
        <filter id="g" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="cg2" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <circle cx="20" cy="18" r="16" fill="none" stroke="url(#cg)" strokeWidth="1" opacity="0.2" />
      <path d="M4 18a16 16 0 0 1 32 0" stroke="url(#cg)" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#g)" />
      <path d="M8 18a12 12 0 0 1 24 0" stroke="url(#dc)" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#g)" />
      <path d="M12 18a8 8 0 0 1 16 0" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#g)" />
      <circle cx="20" cy="18" r="4.5" fill="url(#ec)" filter="url(#cg2)" />
      <circle cx="18.5" cy="16.5" r="1.2" fill="white" opacity="0.9" />
      <line x1="20" y1="25" x2="20" y2="34" stroke="url(#cg)" strokeWidth="2.5" strokeLinecap="round" filter="url(#g)" />
      <circle cx="20" cy="34" r="2" fill="#22d3ee" filter="url(#cg2)" />
    </svg>
  );
}
