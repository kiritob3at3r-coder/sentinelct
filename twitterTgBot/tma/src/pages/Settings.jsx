import React, { useState } from 'react';
import { api } from '../lib/api';

const TOGGLES = [
  { key: 'notify_tweets', label: 'Tweets' },
  { key: 'notify_retweets', label: 'Retweets' },
  { key: 'notify_quotes', label: 'Quotes' },
  { key: 'notify_replies', label: 'Replies' },
  { key: 'notify_photos', label: 'Photos' },
  { key: 'notify_videos', label: 'Videos' },
  { key: 'notify_contracts', label: 'Contracts' },
  { key: 'notify_deleted', label: 'Deleted' },
  { key: 'notify_profileChanges', label: 'Profiles' },
  { key: 'notify_suspensions', label: 'Suspensions' },
  { key: 'notify_pinChanges', label: 'Pin Changes' },
];

export default function Settings({ user, onRefresh }) {
  const [settings, setSettings] = useState({ ...user });

  const toggle = async (key) => {
    const newVal = !settings[key];
    setSettings(s => ({ ...s, [key]: newVal }));
    await api.updateSettings({ [key]: newVal });
    onRefresh();
  };

  return (
    <div>
      <div className="section-title">SYSTEM CONFIG</div>

      <div className="account-item" onClick={() => toggle('alertsEnabled')} style={{ cursor: 'pointer' }}>
        <div>
          <div className="account-name">Alert System</div>
          <div className="account-stats">Master toggle for all notifications</div>
        </div>
        <div className={`toggle-indicator ${settings.alertsEnabled ? 'on' : ''}`} />
      </div>

      <div className="account-item" onClick={() => toggle('ocrEnabled')} style={{ cursor: 'pointer' }}>
        <div>
          <div className="account-name">OCR Scanner</div>
          <div className="account-stats">Extract contracts from images</div>
        </div>
        <div className={`toggle-indicator ${settings.ocrEnabled ? 'on' : ''}`} />
      </div>

      <div className="cyber-divider" />

      <div className="section-title">SIGNAL FILTERS</div>
      <div className="toggle-grid">
        {TOGGLES.map(t => (
          <div key={t.key} className="toggle-item" onClick={() => toggle(t.key)}>
            <span className="label">{t.label}</span>
            <div className={`toggle-indicator ${settings[t.key] ? 'on' : ''}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
