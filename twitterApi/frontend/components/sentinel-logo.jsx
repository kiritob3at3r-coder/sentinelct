import { cn } from "@/lib/utils"

/**
 * SentinelCT Full Logo (Icon + Wordmark) - 3D Version
 */
export function SentinelCTLogo({ className, variant = "light" }) {
  const isDark = variant === "dark"

  return (
    <svg
      viewBox="0 0 220 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-12", className)}
      aria-label="SentinelCT logo"
    >
      <defs>
        <linearGradient id="cyanGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="50%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id="deepCyan" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0891b2" />
        </linearGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="centerGlow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id="eyeCenter" cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#22d3ee" />
        </radialGradient>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#0891b2" floodOpacity="0.4" />
        </filter>
      </defs>

      <g transform="translate(4, 4)">
        <ellipse cx="20" cy="20" rx="18" ry="18" fill="none" stroke="url(#cyanGradient)" strokeWidth="2.5" opacity="0.3" />
        <path d="M4 22a16 16 0 0 1 32 0" stroke="url(#cyanGradient)" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#glow)" />
        <path d="M8 22a12 12 0 0 1 24 0" stroke="url(#deepCyan)" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#glow)" />
        <path d="M12 22a8 8 0 0 1 16 0" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#glow)" />
        <circle cx="20" cy="22" r="5" fill="url(#eyeCenter)" filter="url(#centerGlow)" />
        <circle cx="18" cy="20" r="1.5" fill="white" opacity="0.8" />
        <line x1="20" y1="30" x2="20" y2="40" stroke="url(#cyanGradient)" strokeWidth="2.5" strokeLinecap="round" filter="url(#glow)" />
        <circle cx="20" cy="40" r="2" fill="#22d3ee" filter="url(#centerGlow)" />
      </g>

      <g filter={isDark ? "none" : "url(#shadow)"}>
        <text x="56" y="32" fontFamily="system-ui, -apple-system, sans-serif" fontSize="22" fontWeight="600" fill={isDark ? "#0d1117" : "url(#cyanGradient)"} letterSpacing="-0.02em">
          Sentinel
          <tspan fontWeight="800" fill={isDark ? "#0d1117" : "#22d3ee"}>CT</tspan>
        </text>
      </g>
    </svg>
  )
}

/**
 * SentinelCT Icon Only - 3D Version
 */
export function SentinelCTIcon({ className }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("w-10 h-10", className)}
      aria-label="SentinelCT icon"
    >
      <defs>
        <linearGradient id="iconCyanGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="50%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id="iconDeepCyan" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0891b2" />
        </linearGradient>
        <radialGradient id="iconEyeCenter" cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#22d3ee" />
        </radialGradient>
        <filter id="iconGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.5" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="iconCenterGlow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <circle cx="20" cy="18" r="16" fill="none" stroke="url(#iconCyanGradient)" strokeWidth="1" opacity="0.2" />
      <path d="M4 18a16 16 0 0 1 32 0" stroke="url(#iconCyanGradient)" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#iconGlow)" />
      <path d="M8 18a12 12 0 0 1 24 0" stroke="url(#iconDeepCyan)" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#iconGlow)" />
      <path d="M12 18a8 8 0 0 1 16 0" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" fill="none" filter="url(#iconGlow)" />
      <circle cx="20" cy="18" r="4.5" fill="url(#iconEyeCenter)" filter="url(#iconCenterGlow)" />
      <circle cx="18.5" cy="16.5" r="1.2" fill="white" opacity="0.9" />
      <line x1="20" y1="25" x2="20" y2="34" stroke="url(#iconCyanGradient)" strokeWidth="2.5" strokeLinecap="round" filter="url(#iconGlow)" />
      <circle cx="20" cy="34" r="2" fill="#22d3ee" filter="url(#iconCenterGlow)" />
    </svg>
  )
}
