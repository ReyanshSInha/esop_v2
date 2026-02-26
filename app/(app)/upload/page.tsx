'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase-browser'

export default function UploadPage() {
  const supabase = createClient()
  const [tab, setTab] = useState<'csv' | 'letters'>('csv')
  const [csvText, setCsvText] = useState('')
  const [status, setStatus] = useState('')
  const [importing, setImporting] = useState(false)
  const [results, setResults] = useState<{ success: number; errors: string[] }>({ success: 0, errors: [] })

  async function handleCSVImport() {
    setImporting(true)
    setStatus('Parsing CSV…')
    setResults({ success: 0, errors: [] })

    try {
      const lines = csvText.trim().split('\n')
      if (lines.length < 2) { setStatus('CSV needs a header row and at least one data row.'); setImporting(false); return }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[^a-z_]/g, ''))
      let successCount = 0
      const errors: string[] = []

      for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''))
        const row: Record<string, string> = {}
        headers.forEach((h, idx) => { row[h] = vals[idx] || '' })

        try {
          // Upsert employee
          const empCode = row.employee_code || row.emp_code || row.code || ''
          const empName = row.employee_name || row.name || row.emp_name || ''
          if (!empCode || !empName) { errors.push(`Row ${i + 1}: Missing employee code or name`); continue }

          let { data: emp } = await supabase.from('employees').select('id').eq('employee_code', empCode).single()
          if (!emp) {
            const { data: newEmp, error: empErr } = await supabase.from('employees').insert({
              name: empName,
              employee_code: empCode,
              department: row.department || null,
              designation: row.designation || null,
              join_date: row.join_date || null,
              personal_email: row.personal_email || row.email || null,
            }).select('id').single()
            if (empErr) { errors.push(`Row ${i + 1}: ${empErr.message}`); continue }
            emp = newEmp
          }

          // Create grant if grant data exists
          const grantDate = row.grant_date || row.date_of_grant || ''
          const totalOptions = parseInt(row.total_options || row.options || row.no_of_options || '0')
          if (grantDate && totalOptions > 0 && emp) {
            const { data: gNum } = await supabase.rpc('next_grant_number')
            const grantNumber = row.grant_number || row.grant_no || gNum

            let { data: existingGrant } = await supabase.from('grants').select('id').eq('grant_number', grantNumber).single()
            if (!existingGrant) {
              const { data: grant, error: grantErr } = await supabase.from('grants').insert({
                grant_number: grantNumber,
                employee_id: emp.id,
                grant_date: grantDate,
                total_options: totalOptions,
                status: 'active',
              }).select('id').single()
              if (grantErr) { errors.push(`Row ${i + 1}: Grant - ${grantErr.message}`); continue }
              existingGrant = grant
            }

            // Create vesting events if present
            for (let v = 1; v <= 10; v++) {
              const vDate = row[`vest_date_${v}`] || row[`vesting_date_${v}`] || ''
              const vCount = parseInt(row[`vest_options_${v}`] || row[`vesting_options_${v}`] || '0')
              if (vDate && vCount > 0 && existingGrant) {
                await supabase.from('vesting_events').insert({
                  grant_id: existingGrant.id,
                  employee_id: emp.id,
                  vest_date: vDate,
                  options_count: vCount,
                })
              }
            }
          }
          successCount++
        } catch (e: any) {
          errors.push(`Row ${i + 1}: ${e.message}`)
        }
        setStatus(`Processing row ${i} of ${lines.length - 1}…`)
      }

      setResults({ success: successCount, errors })
      setStatus(`Done! ${successCount} rows imported${errors.length > 0 ? `, ${errors.length} errors` : ''}.`)
    } catch (e: any) {
      setStatus(`Error: ${e.message}`)
    }
    setImporting(false)
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => setCsvText(ev.target?.result as string || '')
    reader.readAsText(file)
  }

  return (
    <div className="space-y-6">
      <h1 className="page-title">Upload Data</h1>

      {/* Tabs */}
      <div className="flex gap-2">
        <button className={`btn ${tab === 'csv' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('csv')}>CSV Import</button>
        <button className={`btn ${tab === 'letters' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('letters')}>Grant Letters</button>
      </div>

      {tab === 'csv' && (
        <div className="card space-y-4">
          <h2 className="section-title">CSV Bulk Import</h2>
          <p className="text-sm text-muted">Upload a CSV with columns: employee_code, employee_name, department, designation, join_date, grant_number, grant_date, total_options, vest_date_1, vest_options_1, etc.</p>

          <div className="flex gap-3">
            <label className="btn btn-secondary cursor-pointer">
              Choose .csv file
              <input type="file" accept=".csv,.tsv" className="hidden" onChange={handleFileUpload} />
            </label>
            <span className="text-xs text-muted self-center">{csvText ? `${csvText.split('\n').length - 1} rows loaded` : 'No file selected'}</span>
          </div>

          <div className="text-xs text-muted">Or paste CSV directly:</div>
          <textarea className="input font-mono text-xs" rows={8} placeholder="employee_code,employee_name,grant_date,total_options,..." value={csvText} onChange={e => setCsvText(e.target.value)} />

          <div className="flex items-center gap-3">
            <button className="btn btn-success" onClick={handleCSVImport} disabled={!csvText || importing}>
              {importing ? 'Importing…' : 'Import CSV'}
            </button>
            {status && <span className="text-sm text-muted">{status}</span>}
          </div>

          {results.errors.length > 0 && (
            <div className="bg-red/10 border border-red/30 rounded-xl p-3 text-sm space-y-1 max-h-40 overflow-y-auto">
              {results.errors.map((err, i) => <div key={i} className="text-red text-xs font-mono">{err}</div>)}
            </div>
          )}
        </div>
      )}

      {tab === 'letters' && (
        <div className="card space-y-4">
          <h2 className="section-title">Bulk Grant Letter Upload</h2>
          <p className="text-sm text-muted">Rename PDFs to start with the grant number (e.g., G-0001_Name.pdf). They&apos;ll auto-match to existing grants.</p>
          <LetterUpload />
        </div>
      )}
    </div>
  )
}

function LetterUpload() {
  const supabase = createClient()
  const [uploading, setUploading] = useState(false)
  const [status, setStatus] = useState('')

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (!files || files.length === 0) return
    setUploading(true)
    let matched = 0, total = 0

    for (const file of Array.from(files)) {
      total++
      setStatus(`Uploading ${total} of ${files.length}…`)
      const grantNum = file.name.split('_')[0]?.toUpperCase()
      const path = `letters/${Date.now()}_${file.name}`

      const { error: upErr } = await supabase.storage.from('grant-letters').upload(path, file)
      if (upErr) { console.error(upErr); continue }

      // Try to match grant
      const { data: grant } = await supabase.from('grants').select('id').eq('grant_number', grantNum).single()
      await supabase.from('grant_letters').insert({
        grant_id: grant?.id || null,
        grant_number: grantNum,
        storage_path: path,
        filename: file.name,
        file_size: file.size,
        matched: !!grant,
      })

      if (grant) {
        await supabase.from('grants').update({ letter_path: path }).eq('id', grant.id)
        matched++
      }
    }

    setStatus(`Done! ${total} uploaded, ${matched} matched to grants.`)
    setUploading(false)
  }

  return (
    <div className="space-y-3">
      <label className="btn btn-primary cursor-pointer">
        {uploading ? 'Uploading…' : 'Select PDF files'}
        <input type="file" accept=".pdf" multiple className="hidden" onChange={handleFiles} disabled={uploading} />
      </label>
      {status && <div className="text-sm text-muted">{status}</div>}
    </div>
  )
}
