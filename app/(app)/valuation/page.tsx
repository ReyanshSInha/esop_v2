'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { formatCurrency, formatDate } from '@/lib/utils'

export default function ValuationPage() {
  const supabase = createClient()
  const [valuations, setValuations] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ effective_date: '', fair_value: '', note: '' })
  const [saving, setSaving] = useState(false)

  async function load() {
    const { data } = await supabase.from('valuations').select('*').order('effective_date', { ascending: false })
    setValuations(data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function handleAdd() {
    if (!form.effective_date || !form.fair_value) return
    setSaving(true)
    await supabase.from('valuations').insert({
      effective_date: form.effective_date,
      fair_value: parseFloat(form.fair_value),
      note: form.note || null,
    })
    setForm({ effective_date: '', fair_value: '', note: '' })
    setSaving(false)
    load()
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this valuation?')) return
    await supabase.from('valuations').delete().eq('id', id)
    load()
  }

  if (loading) return <div className="flex items-center justify-center h-64 text-muted">Loading…</div>

  const latest = valuations[0]

  return (
    <div className="space-y-6">
      <h1 className="page-title">Valuation History</h1>

      {latest && (
        <div className="card-sm bg-blue/5 border-blue/20">
          <div className="stat-label">Current Fair Value per Option</div>
          <div className="stat-value text-blue">{formatCurrency(latest.fair_value)}</div>
          <div className="text-xs text-muted mt-1">Effective {formatDate(latest.effective_date)}</div>
        </div>
      )}

      {/* Add form */}
      <div className="card space-y-4">
        <h2 className="section-title">Add Valuation</h2>
        <div className="flex gap-3 items-end flex-wrap">
          <div>
            <label className="label">Effective Date *</label>
            <input className="input" type="date" value={form.effective_date} onChange={e => setForm({ ...form, effective_date: e.target.value })} />
          </div>
          <div>
            <label className="label">Fair Value (₹) *</label>
            <input className="input font-mono w-36" type="number" step="0.01" value={form.fair_value} onChange={e => setForm({ ...form, fair_value: e.target.value })} placeholder="0.00" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="label">Note</label>
            <input className="input" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="e.g., Series B valuation" />
          </div>
          <button className="btn btn-primary" onClick={handleAdd} disabled={saving || !form.effective_date || !form.fair_value}>
            {saving ? 'Saving…' : 'Add'}
          </button>
        </div>
      </div>

      {/* History table */}
      <div className="table-wrap">
        <table className="w-full">
          <thead><tr className="bg-surface2">
            <th className="th">Effective Date</th>
            <th className="th">Fair Value / Option</th>
            <th className="th">Note</th>
            <th className="th">Added</th>
            <th className="th"></th>
          </tr></thead>
          <tbody>
            {valuations.map((v, i) => (
              <tr key={v.id} className={`hover:bg-surface2/50 ${i === 0 ? 'bg-blue/5' : ''}`}>
                <td className="td td-mono font-semibold">{formatDate(v.effective_date)}</td>
                <td className="td td-mono text-blue font-bold">{formatCurrency(v.fair_value)}</td>
                <td className="td text-muted">{v.note || '—'}</td>
                <td className="td text-xs text-muted">{formatDate(v.created_at)}</td>
                <td className="td"><button className="text-red text-xs hover:underline" onClick={() => handleDelete(v.id)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
