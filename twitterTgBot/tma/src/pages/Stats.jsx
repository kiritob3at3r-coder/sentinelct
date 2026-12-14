import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';

function timeAgo(date) {
  if (!date) return 'never';
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function Stats({ user }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.stats().then(setStats);
  }, []);

  if (!stats) return <div className="loading">COMPILING INTEL</div>;

  return (
    <div>
      <div className="stat-grid">
        <div className="card">
          <div className="card-title">INTERCEPTS</div>
          <div className="card-value">{(stats.totalAlerts || 0).toLocaleString()}</div>
        </div>
        <div className="card">
          <div className="card-title">CONTRACTS</div>
          <div className="card-value">{(stats.totalContracts || 0).toLocaleString()}</div>
        </div>
        <div className="card" style={{ gridColumn: 'span 2' }}>
          <div className="card-title">ACTIVE TARGETS</div>
          <div className="card-value">{stats.trackedCount || 0}</div>
        </div>
      </div>

      {stats.topAccounts && stats.topAccounts.length > 0 && (
        <>
          <div className="section-title">HIGH VALUE TARGETS</div>
          {stats.topAccounts.map((acc, i) => (
            <div key={i} className="account-item">
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span className="rank">#{i + 1}</span>
                <div>
                  <div className="account-name">@{acc.username}</div>
                  <div className="account-stats">
                    {acc.alertCount} intercepts
                    {acc.lastAlertAt && ` · ${timeAgo(acc.lastAlertAt)}`}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
