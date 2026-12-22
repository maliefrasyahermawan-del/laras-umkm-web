import { useState } from 'react'
import { useStore } from '../store.jsx'
import { Btn, Dialog } from '../ui.jsx'
import { answer } from '../lib/jawab.js'

const CONTOH = ['Laba bulan ini berapa?', 'Stok apa yang menipis?', 'Siapa yang perlu ditagih?', 'Produk paling laku?']

export default function Finder({ nav, onClose }) {
  const { db, today } = useStore()
  const [text, setText] = useState('')
  const q = text.trim().toLowerCase()
  const hit = (s) => q.length > 1 && s.toLowerCase().includes(q)
  const results = q ? [
    ...nav.filter(([, label, , words]) => hit(`${label} ${words}`)).map(([id, label]) => [`#/${id}`, label, 'Menu']),
    ...db.products.filter((p) => hit(`${p.name} ${p.sku}`)).map((p) => [`#/produk/${p.id}`, p.name, 'Produk']),
    ...db.materials.filter((m) => hit(m.name)).map((m) => ['#/supplier', m.name, 'Bahan']),
    ...db.suppliers.filter((s) => hit(s.name)).map((s) => ['#/supplier', s.name, 'Supplier']),
    ...db.sales.filter((s) => hit(`${s.id} ${s.customer}`)).reverse().map((s) => [`#/jual/${s.id}`, `${s.id} ${s.customer}`, 'Nota']),
  ].slice(0, 8) : []
  const a = q.length > 2 ? answer(db, today, q) : null
  return (
    <Dialog title="Cari atau tanya Laras" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); const to = results[0]?.[0] ?? a?.[0]; if (to) { location.hash = to; onClose() } }}>
        <input type="text" className="search wide" aria-label="Cari menu, produk, nota, atau tulis pertanyaan" placeholder="Nama produk, nomor nota, atau pertanyaan" value={text} onChange={(e) => setText(e.target.value)} />
      </form>
      <div aria-live="polite">
        {a && <a className="answer" href={a[0]} onClick={onClose}>{a[1]}<small>Buka rinciannya</small></a>}
        {results.length > 0 && <ul className="found">{results.map(([href, label, type], i) => <li key={i}><a href={href} onClick={onClose}><span>{label}</span><small>{type}</small></a></li>)}</ul>}
        {q.length > 2 && !a && !results.length && <p className="calm">Tidak ada yang cocok dengan "{text}". Laras bisa menjawab soal laba, kas, stok, tagihan, margin, dan pajak. Untuk pertanyaan lain, pakai <a className="link" href="#/chat" onClick={onClose}>Chat Laras AI</a>.</p>}
      </div>
      {!q && <div className="asks">{CONTOH.map((c) => <Btn key={c} onClick={() => setText(c)}>{c}</Btn>)}</div>}
    </Dialog>
  )
}
