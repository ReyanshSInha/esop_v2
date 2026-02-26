'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { formatCurrency, formatDate, formatNumber, getVestingStats } from '@/lib/utils'

export default function EmployeePortal() {
  const supabase = createClient()
  const [code, setCode] = useState('')
  const [employee, setEmployee] = useState<any>(null)
  const [grants, setGrants] = useState<any[]>([])
  const [valuation, setValuation] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLookup() {
    if (!code.trim()) return
    setLoading(true)
    setError('')
    setEmployee(null)

    const { data: emp, error: empErr } = await supabase
      .from('employees')
      .select('*')
      .eq('employee_code', code.trim().toUpperCase())
      .single()

    if (empErr || !emp) {
      setError('Employee not found. Check your employee code and try again.')
      setLoading(false)
      return
    }

    setEmployee(emp)

    const { data: g } = await supabase
      .from('grants')
      .select('*, vesting_events(id, vest_date, options_count, status)')
      .eq('employee_id', emp.id)
      .eq('status', 'active')
      .order('grant_date')

    setGrants(g || [])

    const { data: val } = await supabase
      .from('valuations')
      .select('fair_value')
      .order('effective_date', { ascending: false })
      .limit(1)
      .single()

    setValuation(val?.fair_value || null)
    setLoading(false)
  }

  const allEvents = grants.flatMap(g => g.vesting_events || [])
  const totals = getVestingStats(allEvents)
  const totalGrantOptions = grants.reduce((s, g) => s + g.total_options, 0)

  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <h1 className="font-display font-extrabold text-2xl">Employee Portal</h1>
          <p className="text-muted text-sm mt-1">{process.env.NEXT_PUBLIC_COMPANY_NAME || 'ESOP Manager'}</p>
        </div>

        {!employee ? (
          <div className="card max-w-sm mx-auto space-y-4 text-center">
            <p className="text-sm text-muted">Enter your employee code to view your ESOP details</p>
            <input
              className="input text-center font-mono text-lg tracking-wider"
              placeholder="e.g., XIN005"
              value={code}
              onChange={e => setCode(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLookup()}
            />
            <button className="btn btn-primary w-full justify-center" onClick={handleLookup} disabled={loading}>
              {loading ? 'Looking up…' : 'View My ESOPs'}
            </button>
            {error && <p className="text-red text-sm">{error}</p>}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-xl">{employee.name}</h2>
                <p className="text-muted text-sm font-mono">{employee.employee_code} · {employee.department || ''} · {employee.designation || ''}</p>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => { setEmployee(null); setGrants([]); setCode('') }}>← Back</button>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="card-sm">
                <div className="stat-label">Total Options</div>
                <div className="stat-value">{formatNumber(totalGrantOptions)}</div>
              </div>
              <div className="card-sm">
                <div className="stat-label">Vested</div>
                <div className="stat-value text-green">{formatNumber(totals.vested)}</div>
              </div>
              <div className="card-sm">
                <div className="stat-label">Unvested</div>
                <div className="stat-value">{formatNumber(totals.unvested)}</div>
              </div>
              <div className="card-sm">
                <div className="stat-label">Current Value</div>
                <div className="stat-value text-blue">{valuation ? formatCurrency(totals.vested * valuation) : '—'}</div>
              </div>
            </div>

            {/* Progress */}
            <div className="card">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold">Vesting Progress</span>
                <span className="text-sm font-mono text-blue">{totals.pct}%</span>
              </div>
              <div className="progress-bar h-3">
                <div className="progress-fill" style={{ width: `${totals.pct}%` }} />
              </div>
            </div>

            {/* Grants */}
            {grants.map(g => {
              const vs = getVestingStats(g.vesting_events || [])
              return (
                <div key={g.id} className="card space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold">{g.grant_number}</span>
                    <span className="text-xs text-muted">Granted {formatDate(g.grant_date)}</span>
                  </div>
                  <div className="text-sm text-muted">{formatNumber(g.total_options)} options · {vs.pct}% vested</div>

                  {g.vesting_events?.sort((a: any, b: any) => a.vest_date.localeCompare(b.vest_date)).map((ve: any) => (
                    <div key={ve.id} className="flex items-center gap-3 bg-surface2 rounded-lg px-3 py-2 text-sm">
                      <span className="font-mono text-xs w-24">{formatDate(ve.vest_date)}</span>
                      <span className="font-mono font-bold">{formatNumber(ve.options_count)}</span>
                      <span className={`badge ${ve.status === 'vested' ? 'badge-green' : ve.status === 'lapsed' ? 'badge-red' : 'badge-amber'}`}>{ve.status}</span>
                      {ve.status === 'vested' && valuation && (
                        <span className="ml-auto text-xs text-green font-mono">{formatCurrency(ve.options_count * valuation)}</span>
                      )}
                    </div>
                  ))}
                </div>
              )
            })}

            {grants.length === 0 && <div className="card text-center py-8 text-muted">No active grants found.</div>}
          </div>
        )}
      </div>
    </div>
  )
}
