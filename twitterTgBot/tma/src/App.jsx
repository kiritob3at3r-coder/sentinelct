import React, { useState, useEffect } from 'react';
import { initTelegram } from './lib/telegram';
import { api } from './lib/api';
import Logo from './components/Logo';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import Settings from './pages/Settings';
import Billing from './pages/Billing';
import Stats from './pages/Stats';

const TABS = [
  { key: 'Dashboard', icon: '◈' },
  { key: 'Accounts', icon: '◎' },
  { key: 'Settings', icon: '⚙' },
  { key: 'Billing', icon: '◆' },
  { key: 'Stats', icon: '▣' },
];

export default function App() {
  const [tab, setTab] = useState('Dashboard');
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initTelegram();
    api.me().then(d => { setUser(d.user); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const refreshUser = () => api.me().then(d => setUser(d.user));

  if (loading) return (
    <div className="app" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
      <Logo size={56} />
      <div className="loading" style={{ padding: '16px 0 0' }}>INITIALIZING</div>
    </div>
  );

  if (!user) return (
    <div className="app" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh' }}>
      <Logo size={56} />
      <div className="empty" style={{ padding: '16px 0 0' }}>OPEN FROM SENTINELCT BOT</div>
    </div>
  );

  return (
    <div className="app">
      <div className="logo-header">
        <Logo size={32} />
        <div className="wordmark">SENTINEL<span>CT</span></div>
      </div>

      <nav className="nav">
        {TABS.map(t => (
          <button key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>
            {t.key}
          </button>
        ))}
      </nav>

      {tab === 'Dashboard' && <Dashboard user={user} />}
      {tab === 'Accounts' && <Accounts user={user} onRefresh={refreshUser} />}
      {tab === 'Settings' && <Settings user={user} onRefresh={refreshUser} />}
      {tab === 'Billing' && <Billing user={user} onRefresh={refreshUser} />}
      {tab === 'Stats' && <Stats user={user} />}
    </div>
  );
}
