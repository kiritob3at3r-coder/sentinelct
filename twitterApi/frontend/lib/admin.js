/**
 * Try to refresh the access token using the stored refresh token.
 */
async function tryRefreshToken() {
  const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('refreshToken') : null
  if (!refreshToken) return null
  try {
    const res = await fetch('/auth/refresh-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
    if (!res.ok) return null
    const body = await res.json()
    localStorage.setItem('token', body.data.token)
    if (body.data.refreshToken) localStorage.setItem('refreshToken', body.data.refreshToken)
    return body.data.token
  } catch {
    return null
  }
}

/**
 * Admin API helper — all requests go through JWT auth to /admin/dashboard/* endpoints.
 * Automatically refreshes token on 401.
 */
async function adminFetch(path, options = {}) {
  let token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
  let res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  })
  // Auto-refresh on 401
  if (res.status === 401) {
    const newToken = await tryRefreshToken()
    if (newToken) {
      token = newToken
      res = await fetch(path, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...options.headers,
        },
      })
    }
  }
  const body = await res.json()
  if (!res.ok) throw new Error(body.error?.message || `Request failed: ${res.status}`)
  return body.data
}

export const admin = {
  overview: () => adminFetch('/admin/dashboard/overview'),
  users: () => adminFetch('/admin/dashboard/users'),
  userDetail: (id) => adminFetch(`/admin/dashboard/users/${id}`),
  updateUser: (id, data) => adminFetch(`/admin/dashboard/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  payments: (params) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : ''
    return adminFetch(`/admin/dashboard/payments${qs}`)
  },
  paymentStats: () => adminFetch('/admin/dashboard/payments/stats'),
  logs: (params) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : ''
    return adminFetch(`/admin/dashboard/logs${qs}`)
  },
  monitored: () => adminFetch('/admin/dashboard/monitored'),
  addMonitored: (username) => adminFetch('/admin/dashboard/monitored/add', { method: 'POST', body: JSON.stringify({ username }) }),
  removeMonitored: (username) => adminFetch('/admin/dashboard/monitored/remove', { method: 'POST', body: JSON.stringify({ username }) }),
  bulkAddMonitored: (usernames) => adminFetch('/admin/dashboard/monitored/bulk', { method: 'POST', body: JSON.stringify({ usernames }) }),

  keys: () => adminFetch('/admin/dashboard/keys'),
  updateKey: (id, data) => adminFetch(`/admin/dashboard/keys/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteKey: (id) => adminFetch(`/admin/dashboard/keys/${id}`, { method: 'DELETE' }),
  health: () => adminFetch('/admin/dashboard/health'),
  accounts: (params) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : ''
    return adminFetch(`/admin/dashboard/accounts${qs}`)
  },
  addAccount: (data) => adminFetch('/admin/dashboard/accounts', { method: 'POST', body: JSON.stringify(data) }),
  deleteAccount: (username) => adminFetch(`/admin/dashboard/accounts/${username}`, { method: 'DELETE' }),
  ticketUnreadCount: () => adminFetch('/admin/dashboard/tickets/unread-count'),
  tickets: (params) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : ''
    return adminFetch(`/admin/dashboard/tickets${qs}`)
  },
  ticketDetail: (id) => adminFetch(`/admin/dashboard/tickets/${id}`),
  ticketReply: (id, message) => adminFetch(`/admin/dashboard/tickets/${id}/reply`, { method: 'POST', body: JSON.stringify({ message }) }),
  ticketUpdate: (id, data) => adminFetch(`/admin/dashboard/tickets/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  packs: () => adminFetch('/admin/dashboard/packs'),
  createPack: (data) => adminFetch('/admin/dashboard/packs', { method: 'POST', body: JSON.stringify(data) }),
  updatePack: (packId, data) => adminFetch(`/admin/dashboard/packs/${packId}`, { method: 'PUT', body: JSON.stringify(data) }),
  deletePack: (packId) => adminFetch(`/admin/dashboard/packs/${packId}`, { method: 'DELETE' }),

  articles: () => adminFetch('/admin/dashboard/articles'),
  articleDetail: (slug) => adminFetch(`/admin/dashboard/articles/${slug}`),
  createArticle: (data) => adminFetch('/admin/dashboard/articles', { method: 'POST', body: JSON.stringify(data) }),
  updateArticle: (slug, data) => adminFetch(`/admin/dashboard/articles/${slug}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteArticle: (slug) => adminFetch(`/admin/dashboard/articles/${slug}`, { method: 'DELETE' }),

  analytics: (params) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : ''
    return adminFetch(`/admin/dashboard/analytics${qs}`)
  },

  seo: () => adminFetch('/admin/dashboard/seo'),
  updateSeo: (data) => adminFetch('/admin/dashboard/seo', { method: 'PUT', body: JSON.stringify(data) }),
  regenerateSitemap: () => adminFetch('/admin/dashboard/seo/regenerate-sitemap', { method: 'POST' }),

  walletBalances: () => adminFetch('/admin/dashboard/wallets/balances'),
  walletStats: () => adminFetch('/admin/dashboard/wallets/stats'),
  walletUnswept: () => adminFetch('/admin/dashboard/wallets/unswept'),
  walletSweep: () => adminFetch('/admin/dashboard/wallets/sweep', { method: 'POST' }),

  telegram: () => adminFetch('/admin/dashboard/telegram'),

  promos: () => adminFetch('/admin/dashboard/promos/list'),
  promoDetail: (code) => adminFetch(`/admin/dashboard/promos/${code}`),
  createPromo: (data) => adminFetch('/admin/dashboard/promos/create', { method: 'POST', body: JSON.stringify(data) }),
  deletePromo: (code) => adminFetch(`/admin/dashboard/promos/${code}`, { method: 'DELETE' }),
}

async function adminFetchLegacy(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': getAdminKey(),
      ...options.headers,
    },
  })
  const body = await res.json()
  if (!res.ok) throw new Error(body.error?.message || `Request failed: ${res.status}`)
  return body.data
}

function getAdminKey() {
  if (typeof window !== 'undefined') return localStorage.getItem('adminKey') || ''
  return ''
}
