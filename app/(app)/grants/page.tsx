'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { formatDate, formatNumber, getVestingStats } from '@/lib/utils'

export default function GrantsPage() {
  const supabase = createClient()
  const [grants, setGrants] = useState<any[]>([])
  const [employees, setEmployees] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [showDetail, setShowDetail] = useState<any>(null)
  const [form, setForm] = useState({ employee_id: '', grant_date: '', total_options: '', status: 'active', notes: '' })
  const [vestForm, setVestForm] = useState({ vest_date: '', options_count: '' })

  async function load() {
    const { data: g } = await supabase
      .from('grants')
      .select('*, employee:employees(name, employee_code), vesting_events(id, vest_date, options_count, status)')
      .order('created_at', { ascending: false })
    setGrants(g || [])
    const { data: e } = await supabase.from('employees').select('id, name, employee_code').order('name')
    setEmployees(e || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function resetForm() {
    setForm({ employee_id: '', grant_date: '', total_options: '', status: 'active', notes: '' })
    setEditing(null); setShowForm(false)
  }

  async function handleSave() {
    const payload: any = {
      employee_id: form.employee_id,
      grant_date: form.grant_date,
      total_options: parseInt(form.total_options),
      status: form.status,
      notes: form.notes || null,
    }
    if (editing) {
      await supabase.from('grants').update(payload).eq('id', editing.id)
    } else {
      // Get next grant number
      const { data } = await supabase.rpc('next_grant_number')
      payload.grant_number = data
      await supabase.from('grants').insert(payload)
    }
    resetForm(); load()
  }

  async function addVestingEvent(grantId: string, employeeId: string) {
    if (!vestForm.vest_date || !vestForm.options_count) return
    await supabase.from('vesting_events').insert({
      grant_id: grantId,
      employee_id: employeeId,
      vest_date: vestForm.vest_date,
      options_count: parseInt(vestForm.options_count),
    })
    setVestForm({ vest_date: '', options_count: '' })
    load()
    // Reload detail
    const { data } = await supabase.from('grants').select('*, employee:employees(name, employee_code), vesting_events(id, vest_date, options_count, status)').eq('id', grantId).single()
    setShowDetail(data)
  }

  async function deleteVestingEvent(id: string, grantId: string) {
    await supabase.from('vesting_events').delete().eq('id', id)
    load()
    const { data } = await supabase.from('grants').select('*, employee:employees(name, employee_code), vesting_events(id, vest_date, options_count, status)').eq('id', grantId).single()
    setShowDetail(data)
  }

  const filtered = grants.filter(g =>
    g.grant_number?.toLowerCase().includes(search.toLowerCase()) ||
    g.employee?.name?.toLowerCase().includes(search.toLowerCase()) ||
    g.employee?.employee_code?.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) return <div className="flex items-center justify-center h-64 text-muted">Loading…</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="page-title">Grants</h1>
        <button onClick={() => { resetForm(); setShowForm(true) }} className="btn btn-primary">+ New Grant</button>
      </div>

      <input className="input max-w-sm" placeholder="Search by grant #, employee name…" value={search} onChange={e => setSearch(e.target.value)} />

      {/* Grant form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={resetForm}>
          <div className="card max-w-md w-full space-y-4" onClick={e => e.stopPropagation()}>
            <h2 className="section-title">{editing ? 'Edit Grant' : 'New Grant'}</h2>
            <div className="space-y-3">
              <div>
                <label className="label">Employee *</label>
                <select className="input" value={form.employee_id} onChange={e => setForm({ ...form, employee_id: e.target.value })}>
                  <option value="">Select employee…</option>
                  {employees.map(e => <option key={e.id} value={e.id}>{e.employee_code} — {e.name}</option>)}
                </select>
              </div>
              <div><label className="label">Grant Date *</label><input className="input" type="date" value={form.grant_date} onChange={e => setForm({ ...form, grant_date: e.target.value })} /></div>
              <div><label className="label">Total Options *</label><input className="input font-mono" type="number" value={form.total_options} onChange={e => setForm({ ...form, total_options: e.target.value })} /></div>
              <div>
                <label className="label">Status</label>
                <select className="input" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div><label className="label">Notes</label><textarea className="input" rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <button className="btn btn-secondary" onClick={resetForm}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={!form.employee_id || !form.grant_date || !form.total_options}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {showDetail && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowDetail(null)}>
          <div className="card max-w-xl w-full max-h-[90vh] overflow-y-auto space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="section-title">{showDetail.grant_number} — {showDetail.employee?.name}</h2>
              <button className="text-muted hover:text-white" onClick={() => setShowDetail(null)}>✕</button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div><span className="label">Total Options</span><div className="font-mono font-bold">{formatNumber(showDetail.total_options)}</div></div>
              <div><span className="label">Grant Date</span><div>{formatDate(showDetail.grant_date)}</div></div>
              <div><span className="label">Status</span><span className={`badge ${showDetail.status === 'active' ? 'badge-green' : 'badge-red'}`}>{showDetail.status}</span></div>
            </div>

            {/* Vesting events */}
            <div>
              <h3 className="label mb-2">Vesting Schedule</h3>
              {showDetail.vesting_events?.length > 0 ? (
                <div className="space-y-1">
                  {showDetail.vesting_events.sort((a: any, b: any) => a.vest_date.localeCompare(b.vest_date)).map((ve: any) => (
                    <div key={ve.id} className="flex items-center gap-3 bg-surface2 rounded-lg px-3 py-2 text-sm">
                      <span className="font-mono text-xs">{formatDate(ve.vest_date)}</span>
                      <span className="font-mono font-bold">{formatNumber(ve.options_count)}</span>
                      <span className={`badge ${ve.status === 'vested' ? 'badge-green' : ve.status === 'lapsed' ? 'badge-red' : 'badge-amber'}`}>{ve.status}</span>
                      <button className="ml-auto text-red text-xs hover:underline" onClick={() => deleteVestingEvent(ve.id, showDetail.id)}>Remove</button>
                    </div>
                  ))}
                </div>
              ) : <p className="text-muted text-sm">No vesting events yet.</p>}
            </div>

            {/* Add vesting event */}
            <div className="border-t border-border pt-3">
              <h3 className="label mb-2">Add Vesting Event</h3>
              <div className="flex gap-2">
                <input className="input" type="date" value={vestForm.vest_date} onChange={e => setVestForm({ ...vestForm, vest_date: e.target.value })} placeholder="Date" />
                <input className="input w-32 font-mono" type="number" value={vestForm.options_count} onChange={e => setVestForm({ ...vestForm, options_count: e.target.value })} placeholder="Options" />
                <button className="btn btn-primary btn-sm" onClick={() => addVestingEvent(showDetail.id, showDetail.employee_id)}>Add</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="table-wrap">
        <table className="w-full">
          <thead><tr className="bg-surface2">
            <th className="th">Grant #</th>
            <th className="th">Employee</th>
            <th className="th">Grant Date</th>
            <th className="th">Options</th>
            <th className="th">Vested</th>
            <th className="th">Status</th>
            <th className="th">Actions</th>
          </tr></thead>
          <tbody>
            {filtered.map(g => {
              const vs = getVestingStats(g.vesting_events || [])
              return (
                <tr key={g.id} className="hover:bg-surface2/50 cursor-pointer" onClick={() => setShowDetail(g)}>
                  <td className="td td-mono font-semibold">{g.grant_number}</td>
                  <td className="td">{g.employee?.name}<span className="text-muted text-xs ml-2">{g.employee?.employee_code}</span></td>
                  <td className="td td-mono">{formatDate(g.grant_date)}</td>
                  <td className="td td-mono">{formatNumber(g.total_options)}</td>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <div className="progress-bar w-12"><div className="progress-fill" style={{ width: `${vs.pct}%` }} /></div>
                      <span className="text-xs font-mono text-muted">{vs.pct}%</span>
                    </div>
                  </td>
                  <td className="td"><span className={`badge ${g.status === 'active' ? 'badge-green' : g.status === 'draft' ? 'badge-amber' : 'badge-red'}`}>{g.status}</span></td>
                  <td className="td">
                    <button className="text-blue text-xs hover:underline mr-3" onClick={e => { e.stopPropagation(); setEditing(g); setForm({ employee_id: g.employee_id, grant_date: g.grant_date, total_options: String(g.total_options), status: g.status, notes: g.notes || '' }); setShowForm(true) }}>Edit</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="text-xs text-muted">{filtered.length} grants</div>
    </div>
  )
}
