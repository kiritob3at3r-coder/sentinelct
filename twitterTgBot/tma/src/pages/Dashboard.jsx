import React from 'react';

export default function Dashboard({ user }) {
  const planLabel = {
    trial: 'TRIAL', starter: 'STARTER', hunter: 'HUNTER',
    alpha: 'ALPHA', whale: 'WHALE', expired: 'EXPIRED', none: 'NO PLAN',
  }[user.plan] || user.plan?.toUpperCase();

  const expiresAt = user.subscriptionExpiresAt
    ? new Date(user.subscriptionExpiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : null;

  return (
    <div>
      <div className="card plan-card">
        <div className="plan-name">{planLabel}</div>
        <div className="plan-info">
          {user.trackedCount} / {user.totalAccountLimit || 0} ACCOUNTS ACTIVE
        </div>
        {expiresAt && <div className="plan-info">EXPIRES {expiresAt.toUpperCase()}</div>}
      </div>

      <div className="stat-grid">
        <div className="card">
          <div className="card-title">TRACKED</div>
          <div className="card-value">{user.trackedCount}</div>
        </div>
        <div className="card">
          <div className="card-title">ALERTS</div>
          <div className="card-value">{(user.totalAlertsReceived || 0).toLocaleString()}</div>
        </div>
        <div className="card">
          <div className="card-title">CONTRACTS</div>
          <div className="card-value">{(user.totalContractsDetected || 0).toLocaleString()}</div>
        </div>
        <div className="card">
          <div className="card-title">STATUS</div>
          <div className="card-value" style={{
            color: user.alertsEnabled ? 'var(--success)' : 'var(--danger)',
            textShadow: user.alertsEnabled ? '0 0 15px rgba(34,197,94,0.4)' : '0 0 15px rgba(239,68,68,0.4)',
          }}>
            {user.alertsEnabled ? 'ONLINE' : 'OFFLINE'}
          </div>
        </div>
      </div>
    </div>
  );
}
