"use client"

import { createContext, useContext, useState, useEffect } from "react"
import { useRouter } from "next/navigation"

const AuthContext = createContext(null)

/**
 * Try to refresh the access token using the stored refresh token.
 * Returns the new access token on success, null on failure.
 */
async function tryRefreshToken() {
  const refreshToken = localStorage.getItem("refreshToken")
  if (!refreshToken) return null
  try {
    const res = await fetch("/auth/refresh-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    })
    if (!res.ok) return null
    const body = await res.json()
    const newToken = body.data.token
    const newRefresh = body.data.refreshToken
    localStorage.setItem("token", newToken)
    if (newRefresh) localStorage.setItem("refreshToken", newRefresh)
    return newToken
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem("token")
    if (token) {
      fetchUser(token)
    } else {
      setLoading(false)
    }
  }, [])

  const fetchUser = async (token) => {
    try {
      let res = await fetch("/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      })
      // If 401, attempt to refresh
      if (res.status === 401) {
        const newToken = await tryRefreshToken()
        if (newToken) {
          res = await fetch("/auth/me", {
            headers: { Authorization: `Bearer ${newToken}` },
          })
        }
      }
      if (res.ok) {
        const body = await res.json()
        setUser(body.data.user)
      } else {
        localStorage.removeItem("token")
        localStorage.removeItem("refreshToken")
      }
    } catch {
      localStorage.removeItem("token")
      localStorage.removeItem("refreshToken")
    } finally {
      setLoading(false)
    }
  }

  const login = async (email, password, captchaToken) => {
    const res = await fetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, captchaToken }),
    })
    const body = await res.json()
    if (!res.ok) throw new Error(body.error?.message || "Login failed")
    localStorage.setItem("token", body.data.token)
    if (body.data.refreshToken) localStorage.setItem("refreshToken", body.data.refreshToken)
    setUser(body.data.user)
    return body.data
  }

  const register = async (name, email, password, captchaToken) => {
    const res = await fetch("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, captchaToken }),
    })
    const body = await res.json()
    if (!res.ok) throw new Error(body.error?.message || "Registration failed")
    localStorage.setItem("token", body.data.token)
    if (body.data.refreshToken) localStorage.setItem("refreshToken", body.data.refreshToken)
    setUser(body.data.user)
    return body.data
  }

  const logout = () => {
    localStorage.removeItem("token")
    localStorage.removeItem("refreshToken")
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, fetchUser: () => fetchUser(localStorage.getItem("token")) }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}

export function useRequireAuth() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login")
    }
  }, [user, loading, router])

  return { user, loading }
}
