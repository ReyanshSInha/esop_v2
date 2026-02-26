'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { formatDate } from '@/lib/utils'

export default function UserManagementPage() {
  const supabase = createClient()
  const [profiles, setProfiles] = useState<any[]>([])
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: me } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      setCurrentUser(me)
    }
    const { data } = await supabase.from('profiles').select('*').order('created_at')
    setProfiles(data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function changeRole(userId: string, role: string) {
    await supabase.from('profiles').update({ role }).eq('id', userId)
    load()
  }

  async function toggleActive(userId: string, isActive: boolean) {
    await supabase.from('profiles').update({ is_active: !isActive }).eq('id', userId)
    load()
  }

  if (loading) return <div className="flex items-center justify-center h-64 text-muted">Loading…</div>

  if (currentUser?.role !== 'admin') {
    return (
      <div className="space-y-6">
        <h1 className="page-title">User Management</h1>
        <div className="card text-center py-12 text-muted">You need admin access to manage users.</div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h1 className="page-title">User Management</h1>
      <p className="text-sm text-muted">Manage team access. New users get &quot;viewer&quot; role by default when they sign in with Google.</p>

      <div className="table-wrap">
        <table className="w-full">
          <thead><tr className="bg-surface2">
            <th className="th">User</th>
            <th className="th">Email</th>
            <th className="th">Role</th>
            <th className="th">Status</th>
            <th className="th">Joined</th>
            <th className="th">Actions</th>
          </tr></thead>
          <tbody>
            {profiles.map(p => (
              <tr key={p.id} className="hover:bg-surface2/50">
                <td className="td">
                  <div className="flex items-center gap-2">
                    {p.avatar_url && <img src={p.avatar_url} className="w-6 h-6 rounded-full" alt="" />}
                    <span className="font-semibold">{p.full_name || '—'}</span>
                  </div>
                </td>
                <td className="td text-sm text-muted">{p.email}</td>
                <td className="td">
                  <select
                    className="input py-1 px-2 text-xs w-24"
                    value={p.role}
                    onChange={e => changeRole(p.id, e.target.value)}
                    disabled={p.id === currentUser.id}
                  >
                    <option value="admin">Admin</option>
                    <option value="editor">Editor</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </td>
                <td className="td">
                  <span className={`badge ${p.is_active ? 'badge-green' : 'badge-red'}`}>
                    {p.is_active ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td className="td text-xs text-muted">{formatDate(p.created_at)}</td>
                <td className="td">
                  {p.id !== currentUser.id && (
                    <button className="text-xs text-amber hover:underline" onClick={() => toggleActive(p.id, p.is_active)}>
                      {p.is_active ? 'Disable' : 'Enable'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
