import { CaretDown } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Field, Page, Panel, Tag } from '../ui.jsx'
import { LEGAL_GROUPS, LEGAL_STATUS } from '../lib/legal.js'
import { daysBetween } from '../lib/format.js'

export default function Legal() {
  const { db, run, today } = useStore()
  const entry = (id) => db.legal[id] ?? { status: 'Belum', number: '', expiry: '' }
  const save = (id, patch) => run((d) => ({ ...d, legal: { ...d.legal, [id]: { ...entry(id), ...patch } } }))
  const docs = LEGAL_GROUPS.flatMap((g) => g.docs)
  const perlu = docs.filter((d) => entry(d.id).status !== 'Tidak perlu')
  const sudah = perlu.filter((d) => entry(d.id).status === 'Sudah').length
  const next = perlu.find((d) => d.tag === 'Wajib' && entry(d.id).status === 'Belum')
  const expiry = (e) => {
    if (e.status !== 'Sudah' || !e.expiry) return null
    const n = daysBetween(today, e.expiry)
    return n < 0 ? <Tag tone="bad">Habis masa berlaku</Tag> : n <= 60 ? <Tag tone="warn">Habis {n} hari lagi</Tag> : null
  }
  return (
    <Page title="Legalitas" desc="Centang yang sudah kamu punya. Status lain bisa dipilih di sebelahnya.">
      <Panel className="maju">
        <p><b>{sudah} dari {perlu.length} dokumen beres.</b> {next ? `Berikutnya yang wajib: ${next.title}.` : 'Semua yang wajib sudah tercatat.'}</p>
        <div className="split" aria-hidden="true"><span style={{ width: `${(sudah / (perlu.length || 1)) * 100}%` }} /></div>
        <p className="note">Catatan pribadi, bukan bukti resmi. Syarat dan biaya bisa berubah, cek instansinya.</p>
      </Panel>
      {LEGAL_GROUPS.map((g) => (
        <Panel key={g.title} title={g.title} note={g.subtitle}>
          {g.docs.map((d) => {
            const e = entry(d.id)
            const singkat = d.title.replace(/\s*\(.*/, '')
            return (
              <div key={d.id} className={`doc ${e.status === 'Sudah' ? 'beres' : ''}`}>
                <div className="doc-baris">
                  <label className="check"><input type="checkbox" checked={e.status === 'Sudah'} onChange={(x) => save(d.id, { status: x.target.checked ? 'Sudah' : 'Belum' })} /><span>{d.title}<small>{d.tag}</small></span></label>
                  {expiry(e)}
                  <select aria-label={`Status ${singkat}`} value={e.status} onChange={(x) => save(d.id, { status: x.target.value })}>{LEGAL_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
                </div>
                <details>
                  <summary>Apa itu {singkat}?<CaretDown size={16} aria-hidden="true" /></summary>
                  <div className="doc-body">
                    <div>
                      <p>{d.what}</p><p>{d.why}</p>
                      <p><b>Tempat:</b> {d.where}. <b>Biaya:</b> {d.cost}.</p>
                      <ol>{d.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                      {d.reminder && <p className="info">{d.reminder}</p>}
                    </div>
                    <div className="form">
                      <Field label="Nomor dokumen (boleh kosong)"><input defaultValue={e.number} onBlur={(x) => x.target.value !== e.number && save(d.id, { number: x.target.value })} /></Field>
                      <Field label="Berlaku sampai (boleh kosong)"><input type="date" value={e.expiry} onChange={(x) => save(d.id, { expiry: x.target.value })} /></Field>
                    </div>
                  </div>
                </details>
              </div>
            )
          })}
        </Panel>
      ))}
    </Page>
  )
}
