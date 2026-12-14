"use client"

import { useState } from "react"
import { useAuth } from "@/lib/auth"
import { Loader2, AlertTriangle, Eye, EyeOff } from "lucide-react"

export default function SettingsPage() {
  const { user } = useAuth()
  const [name, setName] = useState(user?.name || "")
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmNewPassword, setConfirmNewPassword] = useState("")
  const [showPasswords, setShowPasswords] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordMsg, setPasswordMsg] = useState("")

  const [showDelete, setShowDelete] = useState(false)

  const saveName = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const token = localStorage.getItem("token")
      await fetch("/auth/update-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name }),
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {} finally { setSaving(false) }
  }

  const changePassword = async (e) => {
    e.preventDefault()
    if (newPassword.length < 8) { setPasswordMsg("Password must be at least 8 characters"); return }
    if (newPassword !== confirmNewPassword) { setPasswordMsg("Passwords do not match"); return }
    setPasswordSaving(true)
    setPasswordMsg("")
    try {
      const token = localStorage.getItem("token")
      const res = await fetch("/auth/change-password", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      if (res.ok) {
        setPasswordMsg("Password updated")
        setCurrentPassword("")
        setNewPassword("")
        setConfirmNewPassword("")
      } else {
        const data = await res.json()
        setPasswordMsg(data.error?.message || "Failed")
      }
    } catch {} finally { setPasswordSaving(false) }
  }

  const PasswordToggle = () => (
    <button
      type="button"
      onClick={() => setShowPasswords(!showPasswords)}
      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8b949e] hover:text-[#e6edf3] transition-colors"
    >
      {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
    </button>
  )

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-semibold text-white">Settings</h1>

      {/* Profile */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
        <h2 className="text-sm font-semibold text-[#e6edf3] mb-4">Profile</h2>
        <form onSubmit={saveName} className="space-y-4">
          <div>
            <label className="text-xs text-[#8b949e] block mb-1.5">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee]"
            />
          </div>
          <div>
            <label className="text-xs text-[#8b949e] block mb-1.5">Email</label>
            <input
              type="email"
              value={user?.email || ""}
              disabled
              className="w-full px-4 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#8b949e] text-sm cursor-not-allowed"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-[#22d3ee] text-[#0d1117] text-sm font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {saved ? "Saved!" : "Save Changes"}
          </button>
        </form>
      </div>

      {/* Change Password */}
      <div className="rounded-xl border border-[#30363d] bg-[#161b22] p-6">
        <h2 className="text-sm font-semibold text-[#e6edf3] mb-4">Change Password</h2>
        <form onSubmit={changePassword} className="space-y-4">
          <div>
            <label className="text-xs text-[#8b949e] block mb-1.5">Current Password</label>
            <div className="relative">
              <input
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-4 pr-10 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee]"
                required
              />
              <PasswordToggle />
            </div>
          </div>
          <div>
            <label className="text-xs text-[#8b949e] block mb-1.5">New Password</label>
            <div className="relative">
              <input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 pr-10 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee]"
                required
                minLength={8}
              />
              <PasswordToggle />
            </div>
            {newPassword.length > 0 && newPassword.length < 8 && (
              <p className="text-xs text-[#d29922] mt-1">Password must be at least 8 characters</p>
            )}
          </div>
          <div>
            <label className="text-xs text-[#8b949e] block mb-1.5">Confirm New Password</label>
            <div className="relative">
              <input
                type={showPasswords ? "text" : "password"}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full px-4 pr-10 py-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-[#e6edf3] text-sm focus:outline-none focus:border-[#22d3ee] focus:ring-1 focus:ring-[#22d3ee]"
                required
                minLength={8}
              />
              <PasswordToggle />
            </div>
            {confirmNewPassword.length > 0 && newPassword !== confirmNewPassword && (
              <p className="text-xs text-red-400 mt-1">Passwords do not match</p>
            )}
          </div>
          {passwordMsg && <p className={`text-xs ${passwordMsg === "Password updated" ? "text-green-400" : "text-red-400"}`}>{passwordMsg}</p>}
          <button
            type="submit"
            disabled={passwordSaving}
            className="px-4 py-2 bg-[#22d3ee] text-[#0d1117] text-sm font-semibold rounded-lg hover:bg-[#06b6d4] transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {passwordSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </form>
      </div>

      {/* Delete Account */}
      <div className="rounded-xl border border-red-500/20 bg-[#161b22] p-6">
        <h2 className="text-sm font-semibold text-red-400 mb-2">Danger Zone</h2>
        <p className="text-xs text-[#8b949e] mb-4">Permanently delete your account and all associated data.</p>
        <button
          onClick={() => setShowDelete(true)}
          className="px-4 py-2 rounded-lg border border-red-500/30 text-red-400 text-sm hover:bg-red-500/10 transition-colors"
        >
          Delete Account
        </button>
      </div>

      {showDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="w-full max-w-md mx-4 rounded-xl border border-[#30363d] bg-[#161b22] p-6">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="w-5 h-5 text-red-400" />
              <h3 className="text-lg font-semibold text-white">Delete Account?</h3>
            </div>
            <p className="text-sm text-[#8b949e] mb-6">This cannot be undone. Your API key will be permanently revoked.</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowDelete(false)} className="px-4 py-2 rounded-lg border border-[#30363d] text-[#8b949e] text-sm hover:bg-[#21262d]">Cancel</button>
              <button className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm hover:bg-red-600">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
