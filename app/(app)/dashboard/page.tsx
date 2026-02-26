'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { formatCurrency, formatNumber, pct } from '@/lib/utils'

interface DashStats {
  totalEmployees: number
  activeEmployees: number
  totalGrants: number
  totalOptions: number
  vestedOptions: number
  lapsedOptions: number
  unvestedOptions: number
  latestValuation: number | null
  totalValue: number
}

export default function DashboardPage() {
  const supabase = createClient()
  const [stats, setStats] = useState<DashStats | null>(null)
  const [recentGrants, setRecentGrants] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      // Refresh vesting status (ignore errors if function not yet created)
      try { await supabase.rpc('refresh_vesting_status') } catch {}

      // Get employees
      const { data: employees } = await supabase.from('employees').select('id, exit_date') as { data: any[] | null }
      const totalEmployees = employees?.length || 0
      const activeEmployees = employees?.filter(e => !e.exit_date)?.length || 0

      // Get grants
      const { data: grants } = await supabase.from('grants').select('id, total_options, status') as { data: any[] | null }
      const activeGrants = grants?.filter(g => g.status === 'active') || []
      const totalOptions = activeGrants.reduce((s: number, g: any) => s + g.total_options, 0)

      // Get vesting events
      const { data: events } = await supabase.from('vesting_events').select('options_count, status') as { data: any[] | null }
      const vestedOptions = events?.filter(e => e.status === 'vested').reduce((s: number, e: any) => s + e.options_count, 0) || 0
      const lapsedOptions = events?.filter(e => e.status === 'lapsed').reduce((s: number, e: any) => s + e.options_count, 0) || 0
      const unvestedOptions = totalOptions - vestedOptions - lapsedOptions

      // Get latest valuation
      const { data: val } = await supabase.from('valuations').select('fair_value').order('effective_date', { ascending: false }).limit(1).single() as { data: any }
      const latestValuation = val?.fair_value || null
      const totalValue = latestValuation ? vestedOptions * latestValuation : 0

      setStats({ totalEmployees, activeEmployees, totalGrants: activeGrants.length, totalOptions, vestedOptions, lapsedOptions, unvestedOptions, latestValuation, totalValue })

      // Recent grants
      const { data: recent } = await supabase
        .from('grants')
        .select('*, employee:employees(name, employee_code)')
        .order('created_at', { ascending: false })
        .limit(8)
      setRecentGrants(recent || [])

      setLoading(false)
    }
    load()
  }, [])

  if (loading) return <div className="flex items-center justify-center h-64 text-muted">Loading…</div>
  if (!stats) return null

  return (
    <div className="space-y-6">
      <h1 className="page-title">Dashboard</h1>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Employees" value={formatNumber(stats.activeEmployees)} sub={`${stats.totalEmployees} total`} />
        <StatCard label="Active Grants" value={formatNumber(stats.totalGrants)} sub={`${formatNumber(stats.totalOptions)} options`} />
        <StatCard label="Vested Options" value={formatNumber(stats.vestedOptions)} sub={`${pct(stats.vestedOptions, stats.totalOptions)}% of total`} color="text-green" />
        <StatCard label="Current Value" value={stats.latestValuation ? formatCurrency(stats.totalValue) : '—'} sub={stats.latestValuation ? `@ ${formatCurrency(stats.latestValuation)}/option` : 'No valuation set'} color="text-blue" />
      </div>

      {/* Vesting progress */}
      <div className="card">
        <h2 className="section-title mb-4">Vesting Overview</h2>
        <div className="progress-bar h-3 mb-3">
          <div className="h-full rounded-full flex overflow-hidden">
            <div className="bg-green h-full" style={{ width: `${pct(stats.vestedOptions, stats.totalOptions)}%` }} />
            <div className="bg-red/60 h-full" style={{ width: `${pct(stats.lapsedOptions, stats.totalOptions)}%` }} />
          </div>
        </div>
        <div className="flex gap-6 text-xs font-mono">
          <span className="text-green">● Vested: {formatNumber(stats.vestedOptions)}</span>
          <span className="text-muted">● Unvested: {formatNumber(stats.unvestedOptions)}</span>
          <span className="text-red">● Lapsed: {formatNumber(stats.lapsedOptions)}</span>
        </div>
      </div>

      {/* Recent grants */}
      <div className="card">
        <h2 className="section-title mb-4">Recent Grants</h2>
        {recentGrants.length === 0 ? (
          <p className="text-muted text-sm">No grants yet. Go to Upload to import data.</p>
        ) : (
          <div className="table-wrap">
            <table className="w-full">
              <thead><tr className="bg-surface2">
                <th className="th">Grant #</th>
                <th className="th">Employee</th>
                <th className="th">Options</th>
                <th className="th">Status</th>
              </tr></thead>
              <tbody>
                {recentGrants.map(g => (
                  <tr key={g.id} className="hover:bg-surface2/50">
                    <td className="td td-mono">{g.grant_number}</td>
                    <td className="td">{g.employee?.name || '—'}</td>
                    <td className="td td-mono">{formatNumber(g.total_options)}</td>
                    <td className="td">
                      <span className={`badge ${g.status === 'active' ? 'badge-green' : g.status === 'draft' ? 'badge-amber' : 'badge-red'}`}>
                        {g.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="card-sm">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${color || ''}`}>{value}</div>
      {sub && <div className="text-xs text-muted mt-1">{sub}</div>}
    </div>
  )
}
