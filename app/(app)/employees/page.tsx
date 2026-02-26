'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { formatDate, formatNumber } from '@/lib/utils'
import type { Employee } from '@/lib/database'

export default function EmployeesPage() {
  const supabase = createClient()
  const [employees, setEmployees] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form, setForm] = useState({ name: '', employee_code: '', personal_email: '', official_email: '', phone: '', department: '', designation: '', join_date: '', exit_date: '' })

  async function load() {
    const { data } = await supabase
      .from('employees')
      .select('*, grants(id, total_options, status, vesting_events(options_count, status))')
      .order('name')
    setEmployees(data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function resetForm() {
    setForm({ name: '', employee_code: '', personal_email: '', official_email: '', phone: '', department: '', designation: '', join_date: '', exit_date: '' })
    setEditing(null)
    setShowForm(false)
  }

  function startEdit(emp: any) {
    setForm({
      name: emp.name || '', employee_code: emp.employee_code || '', personal_email: emp.personal_email || '',
      official_email: emp.official_email || '', phone: emp.phone || '', department: emp.department || '',
      designation: emp.designation || '', join_date: emp.join_date || '', exit_date: emp.exit_date || '',
    })
    setEditing(emp)
    setShowForm(true)
  }

  async function handleSave() {
    const payload = { ...form, exit_date: form.exit_date || null, join_date: form.join_date || null }
    if (editing) {
      await supabase.from('employees').update(payload).eq('id', editing.id)
    } else {
      await supabase.from('employees').insert(payload)
    }
    resetForm()
    load()
  }

  const filtered = employees.filter(e =>
    e.name?.toLowerCase().includes(search.toLowerCase()) ||
    e.employee_code?.toLowerCase().includes(search.toLowerCase()) ||
    e.department?.toLowerCase().includes(search.toLowerCase())
  )

  function getEmpStats(emp: any) {
    const grants = emp.grants?.filter((g: any) => g.status === 'active') || []
    const totalOptions = grants.reduce((s: number, g: any) => s + g.total_options, 0)
    const allEvents = grants.flatMap((g: any) => g.vesting_events || [])
    const vested = allEvents.filter((e: any) => e.status === 'vested').reduce((s: number, e: any) => s + e.options_count, 0)
    return { totalOptions, vested, pct: totalOptions > 0 ? Math.round((vested / totalOptions) * 100) : 0 }
  }

  if (loading) return <div className="flex items-center justify-center h-64 text-muted">Loading…</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="page-title">Employees</h1>
        <button onClick={() => { resetForm(); setShowForm(true) }} className="btn btn-primary">+ Add Employee</button>
      </div>

      <input className="input max-w-sm" placeholder="Search by name, code, department…" value={search} onChange={e => setSearch(e.target.value)} />

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => resetForm()}>
          <div className="card max-w-lg w-full max-h-[90vh] overflow-y-auto space-y-4" onClick={e => e.stopPropagation()}>
            <h2 className="section-title">{editing ? 'Edit Employee' : 'Add Employee'}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label className="label">Full Name *</label><input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
              <div><label className="label">Employee Code *</label><input className="input font-mono" value={form.employee_code} onChange={e => setForm({ ...form, employee_code: e.target.value })} /></div>
              <div><label className="label">Department</label><input className="input" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} /></div>
              <div><label className="label">Designation</label><input className="input" value={form.designation} onChange={e => setForm({ ...form, designation: e.target.value })} /></div>
              <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="label">Personal Email</label><input className="input" type="email" value={form.personal_email} onChange={e => setForm({ ...form, personal_email: e.target.value })} /></div>
              <div><label className="label">Official Email</label><input className="input" type="email" value={form.official_email} onChange={e => setForm({ ...form, official_email: e.target.value })} /></div>
              <div><label className="label">Join Date</label><input className="input" type="date" value={form.join_date} onChange={e => setForm({ ...form, join_date: e.target.value })} /></div>
              <div><label className="label">Exit Date</label><input className="input" type="date" value={form.exit_date} onChange={e => setForm({ ...form, exit_date: e.target.value })} /></div>
            </div>
            <div className="flex gap-2 justify-end">
              <button className="btn btn-secondary" onClick={resetForm}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={!form.name || !form.employee_code}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="table-wrap">
        <table className="w-full">
          <thead><tr className="bg-surface2">
            <th className="th">Code</th>
            <th className="th">Name</th>
            <th className="th">Department</th>
            <th className="th">Designation</th>
            <th className="th">Options</th>
            <th className="th">Vested %</th>
            <th className="th">Status</th>
            <th className="th">Actions</th>
          </tr></thead>
          <tbody>
            {filtered.map(emp => {
              const s = getEmpStats(emp)
              const active = !emp.exit_date
              return (
                <tr key={emp.id} className="hover:bg-surface2/50">
                  <td className="td td-mono">{emp.employee_code}</td>
                  <td className="td font-semibold">{emp.name}</td>
                  <td className="td text-muted">{emp.department || '—'}</td>
                  <td className="td text-muted">{emp.designation || '—'}</td>
                  <td className="td td-mono">{formatNumber(s.totalOptions)}</td>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <div className="progress-bar w-16"><div className="progress-fill" style={{ width: `${s.pct}%` }} /></div>
                      <span className="td-mono text-muted">{s.pct}%</span>
                    </div>
                  </td>
                  <td className="td"><span className={`badge ${active ? 'badge-green' : 'badge-red'}`}>{active ? 'Active' : 'Exited'}</span></td>
                  <td className="td"><button className="text-blue text-xs hover:underline" onClick={() => startEdit(emp)}>Edit</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="text-xs text-muted">{filtered.length} employees</div>
    </div>
  )
}
