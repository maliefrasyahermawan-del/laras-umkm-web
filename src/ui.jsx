import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Plus, Trash, X } from '@phosphor-icons/react'
import { parseQty, addDays, rp, rpShort, tgl, tglShort } from './lib/format.js'
import { useStore } from './store.jsx'

/**
 * Tanda LARAS: huruf L yang kakinya menjadi ombak, tiga batang usaha yang meninggi di atasnya, dan matahari di ujungnya.
 * putih dipakai di atas warna laut.
 */
export function Logo({ size = 32, putih }) {
  const id = useId()
  const w = putih ? ['#ffffff', '#dcebff', '#a9d3ff'] : ['#0b3390', '#1556d6', '#3a9df0']
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={w[0]} /><stop offset="1" stopColor={w[1]} /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="1" x2="1" y2="0"><stop stopColor={w[1]} /><stop offset="1" stopColor={w[2]} /></linearGradient>
      </defs>
      <path fill={`url(#${id}a)`} d="M4 6.500a4.500 4.500 0 0 1 9 0V26c0 4.600 2.400 6.700 6.200 6.700 5.800 0 7.600-5.700 14-5.700 4.600 0 8.300 2.300 10.800 6.200-3-1.700-5.700-2.100-8.300-1.200-5.200 1.800-7.200 9-17 9C9.400 41 4 35.300 4 26Z" />
      <path fill={`url(#${id}b)`} d="M14 43.600c14.500 2.200 16-6.500 22.500-7.800 3-.6 5.600.3 7.500 2.300-2.200 4.700-8.200 7.900-16.600 7.900-5.500 0-10-.8-13.400-2.400Z" />
      <rect fill={`url(#${id}b)`} x="17" y="21.500" width="5.500" height="8" rx="2.750" />
      <rect fill={`url(#${id}b)`} x="25.500" y="16" width="5.500" height="9" rx="2.750" />
      <rect fill={`url(#${id}b)`} x="34" y="12.500" width="5.500" height="11.500" rx="2.750" />
      <circle fill={w[putih ? 0 : 1]} cx="36.750" cy="6" r="3.600" />
    </svg>
  )
}

let pernahBuka = false // pemuatan pertama tidak memindah fokus, jadi Tab pertama tetap ke tautan lompat

/** Tanda Chat Laras AI: robot kecil dalam gelembung chat, mulutnya ombak dan antenanya matahari dari logo. */
export function BotIkon({ size = 24, weight, ...p }) {
  const isi = weight === 'fill'
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}>
      <circle cx="16" cy="3.800" r="2" fill="currentColor" stroke="none" />
      <path d="M16 6.500V9M9.500 9h13A5.500 5.500 0 0 1 28 14.500v6a5.500 5.500 0 0 1-5.500 5.500H15l-5.500 4v-4A5.500 5.500 0 0 1 4 20.500v-6A5.500 5.500 0 0 1 9.500 9Z" fill={isi ? 'currentColor' : 'none'} />
      <g stroke={isi ? 'var(--bot-muka, #fff)' : 'currentColor'}><path d="M11.500 14.500v1.500M20.500 14.500v1.500M10.500 20.800c1.800-1.700 3.700-1.700 5.500 0s3.700 1.700 5.500 0" /></g>
    </svg>
  )
}

export function Page({ title, desc, actions, children }) {
  const h = useRef(null)
  useEffect(() => {
    document.title = `${title} | LARAS UMKM`
  }, [title])
  // Pindah halaman: bawa fokus ke judul agar pembaca layar dan papan ketik mulai dari sana.
  useEffect(() => {
    if (pernahBuka) h.current.focus({ preventScroll: true })
    pernahBuka = true
  }, [])
  return (
    <>
      <header className="page-head">
        <div>
          <h1 ref={h} tabIndex={-1}>{title}</h1>
          {desc && <p>{desc}</p>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </header>
      {children}
    </>
  )
}

export const Panel = ({ title, note, actions, children, className = '' }) => (
  <section className={`panel ${className}`}>
    {title && (
      <div className="panel-head">
        <div><h2>{title}</h2>{note && <p className="note">{note}</p>}</div>
        {actions}
      </div>
    )}
    {children}
  </section>
)

export const Btn = ({ kind = 'second', href, className = '', ...p }) =>
  href ? <a className={`btn ${kind} ${className}`} href={href} {...p} /> : <button type="button" className={`btn ${kind} ${className}`} {...p} />

export const Field = ({ label, hint, className = '', children }) => (
  <label className={`field ${className}`}><span className="label">{label}</span>{children}{hint && <span className="hint">{hint}</span>}</label>
)

/** Input rupiah: menampilkan titik ribuan, mengembalikan angka. Kosong dibaca nol. */
export const Money = ({ value, onChange, ...p }) => (
  <span className="money">
    <span aria-hidden="true">Rp</span>
    <input inputMode="numeric" autoComplete="off" value={value ? value.toLocaleString('id-ID') : ''} placeholder="0"
      onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 12)))} {...p} />
  </span>
)

/** Input jumlah yang boleh berkoma. Teksnya disimpan sendiri supaya "2," tidak hilang saat mengetik. */
export function Qty({ value, onChange, ...p }) {
  const [text, setText] = useState(value ? String(value).replace('.', ',') : '')
  const shown = parseQty(text) === value ? text : String(value || '').replace('.', ',')
  return (
    <input className="qty" inputMode="decimal" autoComplete="off" placeholder="0" value={shown}
      onChange={(e) => {
        const s = e.target.value.replace(/[^\d.,]/g, '')
        if (Number.isNaN(parseQty(s))) return
        setText(s)
        onChange(parseQty(s))
      }} {...p} />
  )
}

export const FormError = ({ children }) => <div role="alert">{children && <p className="form-error">{children}</p>}</div>

export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null)
  const { demo } = useStore()
  // Layout effect: dialog harus ditutup sebelum elemennya dicabut supaya browser mengembalikan fokus ke tombol asal.
  useLayoutEffect(() => {
    const d = ref.current
    // Dialog modal menutupi awan dan kursor demo, jadi selama demo dibuka biasa.
    if (demo) d.show(); else d.showModal()
    d.querySelector('input:not([type=file]), select, textarea')?.focus()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className={wide ? 'wide' : ''} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => e.target === ref.current && onClose()}>
      <div className="dialog-body">
        <div className="dialog-head"><h2>{title}</h2><button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}><X size={20} /></button></div>
        {children}
      </div>
    </dialog>
  )
}

/** Dialog berisi formulir. onSave mengembalikan pesan galat, atau null bila berhasil. */
export function FormDialog({ title, submit, danger, onSave, onClose, children, wide }) {
  const [err, setErr] = useState(null)
  return (
    <Dialog title={title} onClose={onClose} wide={wide}>
      <form onSubmit={(e) => { e.preventDefault(); const m = onSave(); if (m) setErr(m); else onClose() }}>
        <div className="form">{children}</div>
        <FormError>{err}</FormError>
        <div className="dialog-foot"><Btn onClick={onClose}>Batal</Btn><Btn kind={danger ? 'danger' : 'primary'} type="submit">{submit}</Btn></div>
      </form>
    </Dialog>
  )
}

const TONE = { habis: 'bad', terlambat: 'bad', batal: 'bad', rugi: 'bad', menipis: 'warn', segera: 'warn', tipis: 'warn', periksa: 'warn', lewat: 'bad' }
export const Tag = ({ children, tone }) => <span className={`tag ${tone ?? TONE[String(children).toLowerCase()] ?? ''}`}>{children}</span>

export const Empty = ({ title, children, action }) => (
  <div className="empty"><Logo size={48} /><h3>{title}</h3><p>{children}</p>{action}</div>
)

/**
 * Tabel yang berubah menjadi daftar di layar sempit.
 * cols: { label, cell(row), num, main } dengan `main` sebagai judul baris saat menjadi daftar.
 */
export function Table({ caption, cols, rows, rowKey, empty, limit = 25 }) {
  const [max, setMax] = useState(limit)
  if (!rows.length) return empty
  return (
    <>
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr>{cols.map((c) => <th key={c.label} scope="col" className={c.num ? 'num' : ''}>{c.hideLabel ? <span className="sr-only">{c.label}</span> : c.label}</th>)}</tr></thead>
        <tbody>
          {rows.slice(0, max).map((r) => (
            <tr key={rowKey(r)}>
              {cols.map((c) => <td key={c.label} data-label={c.hideLabel ? '' : c.label} className={`${c.num ? 'num' : ''} ${c.main ? 'main-cell' : ''} ${c.hideLabel ? 'row-actions' : ''}`}>{c.cell(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > max && <div className="more"><Btn onClick={() => setMax(max + 50)}>Tampilkan {Math.min(50, rows.length - max)} lagi dari {rows.length - max}</Btn></div>}
    </>
  )
}

export const Tabs = ({ label, options, value, onChange }) => (
  <div className="segmented" role="group" aria-label={label}>
    {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
  </div>
)

export const Search = ({ label, value, onChange }) => (
  <input type="search" className="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} />
)

export function useRange(initial = 'bulan') {
  const { today } = useStore()
  const [mode, setMode] = useState(initial)
  const [custom, setCustom] = useState({ from: addDays(today, -29), to: today })
  const preset = { 7: addDays(today, -6), 30: addDays(today, -29), 90: addDays(today, -89), bulan: `${today.slice(0, 8)}01` }
  const range = mode === 'bebas' ? custom : { from: preset[mode], to: today }
  const picker = (
    <div className="range">
      <Tabs label="Periode" value={mode} onChange={setMode} options={[['7', '7 hari'], ['30', '30 hari'], ['bulan', 'Bulan ini'], ['90', '90 hari'], ['bebas', 'Pilih tanggal']]} />
      {mode === 'bebas'
        ? <div className="range-dates">
            <input type="date" aria-label="Dari tanggal" value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} />
            <span>sampai</span>
            <input type="date" aria-label="Sampai tanggal" value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} />
          </div>
        : <span className="note">{tgl(range.from)} sampai {tgl(range.to)}</span>}
    </div>
  )
  return { ...range, picker }
}

/** Grafik batang dua seri per minggu, dengan garis nol dan tabel angka sebagai pendamping. */
export function WeekBars({ data, a, b, title }) {
  const [on, setOn] = useState(null)
  const vals = data.flatMap((d) => [d[a.key], d[b.key]])
  const hi = Math.max(1, ...vals)
  const lo = Math.min(0, ...vals)
  const span = hi - lo
  const y = (v) => (Math.abs(v) / span) * 100
  const base = (-lo / span) * 100
  const bar = (v, cls) => <span className={`bar ${cls} ${v < 0 ? 'neg' : ''}`} style={{ height: `${y(v)}%`, bottom: `${v < 0 ? base - y(v) : base}%` }} />
  const d = data[on ?? data.length - 1]
  return (
    <figure className="chart">
      <figcaption>
        <span className="legend"><i className="k1" />{a.label}</span>
        <span className="legend"><i className="k2" />{b.label}</span>
        <span className="readout" aria-live="polite">{tglShort(d.from)} sampai {tglShort(d.to)}: {a.label.toLowerCase()} <b>{rp(d[a.key])}</b>, {b.label.toLowerCase()} <b>{rp(d[b.key])}</b></span>
      </figcaption>
      <div className="plot" role="group" aria-label={title}>
        <span className="axis-max">{rpShort(hi)}</span>
        <span className="zero" style={{ bottom: `${base}%` }} />
        {data.map((w, i) => (
          <button type="button" key={w.from} className={`week ${i === (on ?? data.length - 1) ? 'on' : ''}`} onClick={() => setOn(i)} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)}
            aria-label={`${tglShort(w.from)} sampai ${tglShort(w.to)}, ${a.label} ${rp(w[a.key])}, ${b.label} ${rp(w[b.key])}`}>
            {bar(w[a.key], 'k1')}{bar(w[b.key], 'k2')}
          </button>
        ))}
      </div>
      <div className="week-labels" aria-hidden="true">{data.map((w) => <span key={w.from}>{tglShort(w.from)}</span>)}</div>
    </figure>
  )
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Susunan modal satu produk: resep bahan, upah, dan biaya lain, atau harga beli. Dipakai di katalog dan halaman harga. */
export function CostEditor({ p, set }) {
  const { db } = useStore()
  const line = (n, patch) => set({ recipe: p.recipe.map((r, i) => (i === n ? { ...r, ...patch } : r)) })
  return (
    <>
      <Tabs label="Cara menghitung modal" value={p.costMode} onChange={(costMode) => set({ costMode })} options={[['resep', 'Dibuat sendiri, pakai resep'], ['manual', 'Beli jadi']]} />
      {p.costMode === 'resep' ? (
        <>
          {!db.materials.length && <p className="alert">Belum ada bahan. <a className="link" href="#/supplier">Tambah bahan di menu Supplier</a> dulu.</p>}
          <ul className="buy-lines">
            {p.recipe.map((r, n) => {
              const mat = db.materials.find((x) => x.id === r.materialId)
              return (
                <li key={n}>
                  <Field label="Bahan"><select value={r.materialId} onChange={(e) => line(n, { materialId: e.target.value })}><option value="">Pilih bahan</option>{db.materials.map((x) => <option key={x.id} value={x.id}>{x.name}, {rp(x.price)} per {x.unit} ({db.suppliers.find((s) => s.id === x.supplierId)?.name})</option>)}</select></Field>
                  <Field label={`Jumlah${mat ? ` (${mat.unit})` : ''}`}><Qty value={r.qty} onChange={(qty) => line(n, { qty })} /></Field>
                  <div className="line-cost"><span className="label">Biaya</span><b>{rp((mat?.price ?? 0) * r.qty)}</b></div>
                  <button type="button" className="icon-btn" aria-label={`Hapus ${mat?.name ?? `baris ${n + 1}`}`} onClick={() => set({ recipe: p.recipe.filter((_, i) => i !== n) })}><Trash size={18} /></button>
                </li>
              )
            })}
          </ul>
          <Btn onClick={() => set({ recipe: [...p.recipe, { materialId: '', qty: 0 }] })}><Plus size={16} aria-hidden="true" />Tambah bahan</Btn>
          <div className="form two gap-top">
            <Field label="Upah per produk"><Money value={p.labor} onChange={(labor) => set({ labor })} /></Field>
            <Field label="Biaya lain per produk" hint="Listrik, gas, atau penyusutan alat."><Money value={p.overhead} onChange={(overhead) => set({ overhead })} /></Field>
          </div>
        </>
      ) : <Field label="Harga beli per produk" hint="Diperbarui otomatis saat pembelian dicatat."><Money value={p.cost} onChange={(v) => set({ cost: v })} /></Field>}
    </>
  )
}
