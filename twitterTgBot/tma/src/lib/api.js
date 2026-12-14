const BASE = '/tgbot/api';

function getInitData() {
  if (window.Telegram?.WebApp?.initData) {
    return window.Telegram.WebApp.initData;
  }
  return '';
}

async function apiFetch(path, opts = {}) {
  const initData = getInitData();
  const fetchOpts = {
    method: opts.method || 'GET',
    headers: {
      Authorization: `tma ${initData}`,
      ...opts.headers,
    },
  };
  if (opts.body) {
    fetchOpts.headers['Content-Type'] = 'application/json';
    fetchOpts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(`${BASE}${path}`, fetchOpts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  me: () => apiFetch('/me'),
  accounts: ({ page = 0, limit = 25, search = '' } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (search) params.set('search', search);
    return apiFetch(`/accounts?${params}`);
  },
  addAccount: (username) => apiFetch('/accounts', { method: 'POST', body: { username } }),
  bulkImport: (usernames) => apiFetch('/accounts/bulk', { method: 'POST', body: { usernames } }),
  removeAccount: (username) => apiFetch(`/accounts/${username}`, { method: 'DELETE' }),
  toggleAccount: (username, isActive) => apiFetch(`/accounts/${username}`, { method: 'PATCH', body: { isActive } }),
  updateSettings: (settings) => apiFetch('/settings', { method: 'PUT', body: settings }),
  stats: () => apiFetch('/stats'),
  createPayment: (data) => apiFetch('/payment/create', { method: 'POST', body: data }),
  paymentStatus: (id) => apiFetch(`/payment/status/${id}`),
  paymentHistory: () => apiFetch('/payment/history'),
  applyPromo: (code, plan) => apiFetch('/promo/apply', { method: 'POST', body: { code, plan } }),
};
