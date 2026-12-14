import React, { useState } from 'react';
import { api } from '../lib/api';

const PLANS = {
  starter: { label: 'STARTER', accounts: 25, price: 15 },
  hunter: { label: 'HUNTER', accounts: 75, price: 45 },
  alpha: { label: 'ALPHA', accounts: 200, price: 99 },
  whale: { label: 'WHALE', accounts: 500, price: 199 },
};

export default function Billing({ user, onRefresh }) {
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const expiresAt = user.subscriptionExpiresAt
    ? new Date(user.subscriptionExpiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : 'N/A';

  const loadHistory = async () => {
    const data = await api.paymentHistory();
    setHistory(data.payments);
    setShowHistory(true);
  };

  return (
    <div>
      <div className="card plan-card">
        <div className="plan-name">{PLANS[user.plan]?.label || user.plan?.toUpperCase() || 'NO PLAN'}</div>
        <div className="plan-info">
          {user.baseAccountLimit || 0} BASE + {user.extraAccounts || 0} EXTRA = {user.totalAccountLimit || 0} SLOTS
        </div>
        <div className="plan-info">EXPIRES: {expiresAt.toUpperCase()}</div>
      </div>

      <div className="section-title">UPGRADE TIER</div>
      <div style={{ marginBottom: 16 }}>
        {Object.entries(PLANS)
          .filter(([key]) => key !== user.plan)
          .map(([key, plan]) => (
            <div key={key} className="plan-option">
              <div>
                <div className="plan-opt-name">{plan.label}</div>
                <div className="plan-opt-info">{plan.accounts} targets</div>
              </div>
              <div className="plan-opt-price">${plan.price}<span style={{ fontSize: 10, color: 'var(--text-muted)' }}>/mo</span></div>
            </div>
          ))}
        <div className="hint">Use the bot menu to complete crypto payments.</div>
      </div>

      <button className="btn btn-primary btn-block" onClick={loadHistory} style={{ marginBottom: 12 }}>
        {showHistory ? 'REFRESH' : 'TRANSACTION LOG'}
      </button>

      {showHistory && (
        history.length === 0 ? (
          <div className="empty">NO TRANSACTIONS</div>
        ) : (
          history.map(p => (
            <div key={p._id} className="account-item">
              <div>
                <div className="account-name">
                  <span className="status-icon">
                    {p.status === 'credited' || p.status === 'confirmed' ? '✅' : p.status === 'expired' ? '❌' : '⏳'}
                  </span>
                  ${p.priceUsd} — {p.type}
                </div>
                <div className="account-stats">{new Date(p.createdAt).toLocaleDateString()}</div>
              </div>
            </div>
          ))
        )
      )}
    </div>
  );
}
