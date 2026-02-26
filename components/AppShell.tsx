'use client'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-browser'
import { useEffect, useState } from 'react'
import type { Profile } from '@/lib/database'

const NAV = [
  { href: '/dashboard',        label: 'Dashboard',  icon: '◉' },
  { href: '/employees',        label: 'Employees',  icon: '◎' },
  { href: '/grants',           label: 'Grants',     icon: '⬡' },
  { href: '/upload',           label: 'Upload',     icon: '⇧' },
  { href: '/valuation',        label: 'Valuation',  icon: '◈' },
  { href: '/user-management',  label: 'Users',      icon: '⊕' },
]

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      if (data) setProfile(data as Profile)
    }
    load()
  }, [])

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className={`${collapsed ? 'w-16' : 'w-56'} flex-shrink-0 bg-surface border-r border-border flex flex-col transition-all duration-200`}>
        <div className="p-4 border-b border-border flex items-center gap-2">
          {!collapsed && <h1 className="font-display font-extrabold text-sm tracking-tight">ESOP Manager</h1>}
          <button onClick={() => setCollapsed(!collapsed)} className="ml-auto text-muted hover:text-white text-xs">
            {collapsed ? '→' : '←'}
          </button>
        </div>
        <nav className="flex-1 py-2 space-y-0.5 px-2">
          {NAV.map(item => {
            const active = pathname.startsWith(item.href)
            const show = item.href === '/user-management' ? profile?.role === 'admin' : true
            if (!show) return null
            return (
              <a
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                  active ? 'bg-blue/10 text-blue font-semibold' : 'text-muted hover:text-white hover:bg-surface2'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                {!collapsed && <span>{item.label}</span>}
              </a>
            )
          })}
        </nav>
        <div className="p-3 border-t border-border">
          {!collapsed && profile && (
            <div className="mb-2 px-2">
              <div className="text-xs font-semibold truncate">{profile.full_name || profile.email}</div>
              <div className="text-[10px] text-muted font-mono uppercase">{profile.role}</div>
            </div>
          )}
          <button onClick={handleSignOut} className="w-full text-left px-3 py-1.5 text-xs text-muted hover:text-red transition-colors rounded-lg hover:bg-surface2">
            {collapsed ? '⏻' : 'Sign out'}
          </button>
        </div>
      </aside>
      {/* Main */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        {children}
      </main>
    </div>
  )
}
