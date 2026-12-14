import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';

const PAGE_SIZE = 25;

export default function Accounts({ user, onRefresh }) {
  const [accounts, setAccounts] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkInput, setBulkInput] = useState('');
  const [bulkAdding, setBulkAdding] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const load = useCallback((p = page, s = search) => {
    setLoading(true);
    api.accounts({ page: p, limit: PAGE_SIZE, search: s }).then(d => {
      setAccounts(d.accounts);
      setTotal(d.total);
      setTotalPages(d.totalPages || 1);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [page, search]);

  useEffect(() => { load(page, search); }, [page]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => { setPage(0); load(0, search); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const handleAdd = async () => {
    if (!input.trim()) return;
    setError('');
    setAdding(true);
    try {
      await api.addAccount(input.trim());
      setInput('');
      load(page, search);
      onRefresh();
    } catch (err) {
      setError(err.message);
    }
    setAdding(false);
  };

  const handleBulkImport = async () => {
    if (!bulkInput.trim()) return;
    setBulkResult(null);
    setBulkAdding(true);
    try {
      const parts = bulkInput.split(/[,\n]+/).map(s => s.trim()).filter(Boolean);
      if (parts.length === 0) return;
      const result = await api.bulkImport(parts);
      setBulkResult(result);
      load(page, search);
      onRefresh();
    } catch (err) {
      setBulkResult({ error: err.message });
    }
    setBulkAdding(false);
  };

  const closeBulk = () => {
    setBulkOpen(false);
    setBulkInput('');
    setBulkResult(null);
  };

  const handleToggle = async (username, isActive) => {
    await api.toggleAccount(username, isActive);
    load(page, search);
  };

  const handleRemove = async (username) => {
    if (!confirm(`Remove @${username}?`)) return;
    await api.removeAccount(username);
    load(page, search);
    onRefresh();
  };

  return (
    <div>
      <div className="section-title">
        TARGETS ({user.trackedCount}/{user.totalAccountLimit || 0})
      </div>

      <div className="input-group" style={{ display: 'flex', gap: 8 }}>
        <input
          className="input"
          placeholder="@username"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
        />
        <button className="btn btn-primary" onClick={handleAdd} disabled={adding} style={{ whiteSpace: 'nowrap' }}>
          {adding ? '...' : '+ ADD'}
        </button>
      </div>
      {error && (
        <div style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          color: 'var(--danger)',
          marginBottom: 12,
        }}>
          {error}
        </div>
      )}

      <button
        className="btn btn-block"
        onClick={() => setBulkOpen(true)}
        style={{
          marginBottom: 14,
          background: 'rgba(34, 211, 238, 0.08)',
          color: 'var(--accent)',
          border: '1px solid var(--border)',
          fontSize: 12,
          fontFamily: 'var(--font-mono)',
          letterSpacing: '0.06em',
        }}
      >
        BULK IMPORT
      </button>

      {/* Search filter */}
      {(user.trackedCount > PAGE_SIZE || search) && (
        <div className="input-group" style={{ marginBottom: 12 }}>
          <input
            className="input"
            placeholder="Search accounts..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ fontSize: 12 }}
          />
        </div>
      )}

      {bulkOpen && (
        <div className="modal-overlay" onClick={closeBulk}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <span>BULK IMPORT</span>
              <button className="modal-close" onClick={closeBulk}>&times;</button>
            </div>
            <div className="modal-body">
              <div className="hint" style={{ marginTop: 0, marginBottom: 8 }}>
                Paste usernames — one per line or comma-separated.
                Max: {Math.max(0, (user.totalAccountLimit || 0) - (user.trackedCount || 0))} slots available.
              </div>
              <textarea
                className="input"
                rows={8}
                placeholder={"pumpdotfun\nelonmusk\nvitalikbuterin"}
                value={bulkInput}
                onChange={e => setBulkInput(e.target.value)}
                style={{ resize: 'vertical', fontFamily: 'var(--font-mono)', fontSize: 12 }}
              />
              {bulkResult && !bulkResult.error && (
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, marginTop: 8, lineHeight: 1.6 }}>
                  {bulkResult.added?.length > 0 && (
                    <div style={{ color: 'var(--success)' }}>Added: {bulkResult.added.length}</div>
                  )}
                  {bulkResult.duplicate?.length > 0 && (
                    <div style={{ color: 'var(--warning)' }}>Already tracked: {bulkResult.duplicate.length}</div>
                  )}
                  {bulkResult.notFound?.length > 0 && (
                    <div style={{ color: 'var(--danger)' }}>Not found: {bulkResult.notFound.join(', ')}</div>
                  )}
                </div>
              )}
              {bulkResult?.error && (
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--danger)', marginTop: 8 }}>
                  {bulkResult.error}
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={closeBulk} style={{ background: 'rgba(100,116,139,0.2)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleBulkImport} disabled={bulkAdding}>
                {bulkAdding ? 'Importing...' : 'Import'}
              </button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="loading">SCANNING TARGETS</div>
      ) : accounts.length === 0 ? (
        <div className="empty">{search ? 'NO MATCHES' : 'NO TARGETS ACQUIRED'}</div>
      ) : (
        <>
          {accounts.map(acc => (
            <div key={acc._id} className="account-item">
              <div>
                <div className="account-name">
                  <span className={`status-dot ${acc.isActive ? 'active' : 'paused'}`} />
                  @{acc.twitterUsername}
                </div>
                <div className="account-stats">{acc.alertCount || 0} alerts intercepted</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className={`btn btn-sm ${acc.isActive ? 'btn-pause' : 'btn-resume'}`}
                  onClick={() => handleToggle(acc.twitterUsername, !acc.isActive)}
                >
                  {acc.isActive ? 'Pause' : 'Resume'}
                </button>
                <button className="btn btn-sm btn-danger" onClick={() => handleRemove(acc.twitterUsername)}>
                  Drop
                </button>
              </div>
            </div>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              marginTop: 14,
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
            }}>
              <button
                className="btn btn-sm"
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                style={{
                  background: 'rgba(34, 211, 238, 0.1)',
                  color: page === 0 ? 'var(--text-dim)' : 'var(--accent)',
                  border: '1px solid var(--border)',
                }}
              >
                PREV
              </button>
              <span style={{ color: 'var(--text-muted)' }}>
                {page + 1} / {totalPages}
              </span>
              <button
                className="btn btn-sm"
                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                style={{
                  background: 'rgba(34, 211, 238, 0.1)',
                  color: page >= totalPages - 1 ? 'var(--text-dim)' : 'var(--accent)',
                  border: '1px solid var(--border)',
                }}
              >
                NEXT
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
