import { useEffect, useRef, useState } from 'react'
import { ArrowUp, PencilSimpleLine, Stop, Trash } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { BotIkon, Btn } from '../ui.jsx'
import { AI, NALAR } from '../lib/ai-providers.js'
import { TUJUAN, answer, perintahChat } from '../lib/jawab.js'
import { chatAi, daftarAi } from '../lib/scan.js'

const SARAN = ['Kenapa laba bulan ini naik atau turun?', 'Apa yang sebaiknya aku kerjakan minggu ini?', 'Kas cukup tidak untuk belanja bahan?', 'Produk mana yang harganya perlu dinaikkan?']
const SARAN_LOKAL = ['Apa yang perlu dikerjakan minggu ini?', 'Laba bulan ini berapa?', 'Siapa yang perlu ditagih?', 'Produk paling laku?']
const MAKS_CHAT = 20

const baca = (kunci) => { try { return JSON.parse(localStorage.getItem(kunci)) ?? [] } catch { return [] } }

const Tebal = ({ children }) => children.split(/\*\*(.+?)\*\*/).map((t, i) => (i % 2 ? <b key={i}>{t}</b> : t))
/** Menampilkan paragraf, daftar, tebal, dan tautan halaman. Yang lain dibiarkan sebagai teks biasa. */
function Teks({ isi }) {
  const tujuan = [...new Set([...isi.matchAll(/\[\[([a-z]+)\]\]/g)].map((m) => m[1]))].filter((k) => Object.hasOwn(TUJUAN, k))
  const blok = []
  for (const mentah of isi.replace(/\[\[[^\]]*(\]\]|\]?$)/g, '').split('\n')) {
    const b = mentah.trim().replace(/^#+\s*/, '')
    if (!b) continue
    const butir = /^(?:[-*•]|\d+[.)])\s+(.*)/.exec(b)
    if (!butir) blok.push(b)
    else if (Array.isArray(blok.at(-1))) blok.at(-1).push(butir[1])
    else blok.push([butir[1]])
  }
  return (
    <>
      {blok.map((b, i) => (Array.isArray(b) ? <ul key={i}>{b.map((x, n) => <li key={n}><Tebal>{x}</Tebal></li>)}</ul> : <p key={i}><Tebal>{b}</Tebal></p>))}
      {tujuan.length > 0 && <div className="actions">{tujuan.map((k) => <Btn key={k} href={`#/${k}`}>Buka {TUJUAN[k]}</Btn>)}</div>}
    </>
  )
}

export default function Chat() {
  const { db, today, user } = useStore()
  const kunci = `laras_chat:${user?.email ?? `coba ${db.usaha.name}`}`
  const [model] = useState(daftarAi)
  const [pakai, setPakai] = useState(model.length ? 0 : -1)
  const [effort, setEffort] = useState(model[0]?.effort ?? 'low')
  const [semua, setSemua] = useState(() => baca(kunci))
  const [id, setId] = useState(null)
  const [text, setText] = useState('')
  const [jalan, setJalan] = useState(null)
  const [err, setErr] = useState(null)
  const henti = useRef(null)
  const isi = useRef(null)
  const kotak = useRef(null)
  const judul = useRef(null)
  const pesan = semua.find((c) => c.id === id)?.pesan ?? []
  const cfg = model[pakai]

  useEffect(() => { document.title = 'Chat Laras AI | LARAS UMKM'; judul.current.focus({ preventScroll: true }); return () => henti.current?.abort() }, [])
  useEffect(() => { isi.current.scrollTop = isi.current.scrollHeight }, [pesan.length, jalan])

  const simpan = (list) => {
    const l = list.slice(0, MAKS_CHAT)
    setSemua(l)
    try { localStorage.setItem(kunci, JSON.stringify(l)) } catch { /* penyimpanan penuh, chat tetap tampil sampai halaman ditutup */ }
  }
  const baru = () => { henti.current?.abort(); setId(null); setErr(null); kotak.current.focus() }

  /** `sebelum` diisi saat mengulang pertanyaan terakhir, supaya pertanyaannya tidak tercatat dua kali. */
  const kirim = async (tanya, sebelum = pesan) => {
    tanya = tanya.trim()
    if (!tanya || jalan !== null) return
    const ini = id ?? crypto.randomUUID()
    const lain = semua.filter((c) => c.id !== ini)
    const nama = semua.find((c) => c.id === ini)?.judul ?? tanya.slice(0, 60)
    const riwayat = [...sebelum, { role: 'user', content: tanya }]
    const tulis = (p) => simpan([{ id: ini, judul: nama, pesan: p }, ...lain])
    setId(ini); setText(''); setErr(null); tulis(riwayat)
    if (!cfg) {
      const a = answer(db, today, tanya.toLowerCase())
      const [, hal] = /^#\/([a-z]+)/.exec(a?.[0] ?? '') ?? []
      return tulis([...riwayat, { role: 'assistant', content: a ? `${a[1]}\n[[${hal}]]` : 'Mode statis belum bisa menjawab itu. Coba tanya laba, omzet, kas, stok, kedaluwarsa, tagihan, pelanggan, margin, titik impas, atau pajak.' }])
    }
    const ac = (henti.current = new AbortController())
    let hasil = ''
    setJalan('')
    try {
      await chatAi({ ...cfg, effort }, [{ role: 'system', content: perintahChat(db, today) }, ...riwayat.slice(-12)], { signal: ac.signal, onText: (t) => { hasil = t; setJalan(t) } })
    } catch (e) { if (e.name !== 'AbortError') setErr(e.message) }
    if (hasil) tulis([...riwayat, { role: 'assistant', content: hasil }])
    setJalan(null)
  }

  return (
    <div className="obrolan">
      <header>
        <h1 ref={judul} tabIndex={-1}><span className="bot"><BotIkon size={22} weight="fill" aria-hidden="true" /></span>Chat Laras AI</h1>
        {semua.length > 0 && <select aria-label="Riwayat chat" value={id ?? ''} disabled={jalan !== null} onChange={(e) => { setErr(null); setId(e.target.value || null) }}><option value="">Chat baru</option>{semua.map((c) => <option key={c.id} value={c.id}>{c.judul}</option>)}</select>}
        {id && <button type="button" className="icon-btn" aria-label="Hapus chat ini" disabled={jalan !== null} onClick={() => { simpan(semua.filter((c) => c.id !== id)); baru() }}><Trash size={18} /></button>}
        {id && <button type="button" className="icon-btn" aria-label="Mulai chat baru" onClick={baru}><PencilSimpleLine size={18} /></button>}
      </header>

      <div className="obrolan-isi" ref={isi} role="log" aria-label="Percakapan" aria-busy={jalan !== null} tabIndex={0}>
        {!pesan.length ? (
          <div className="sapa">
            <span className="bot besar"><BotIkon size={44} weight="fill" aria-hidden="true" /></span>
            <h2>Mau tahu apa soal {db.usaha.name}?</h2>
            <p>{cfg ? 'Tanya penjualan, kas, harga, atau strategi. Jawabannya memakai catatanmu sendiri.' : 'Pilih pertanyaan di bawah atau ketik sendiri. Jawabannya dihitung langsung dari catatanmu.'}</p>
            <ul>{(cfg ? SARAN : SARAN_LOKAL).map((s) => <li key={s}><button type="button" onClick={() => kirim(s)}>{s}</button></li>)}</ul>
          </div>
        ) : pesan.map((p, i) => (
          <div key={i} className={`pesan ${p.role === 'user' ? 'saya' : 'laras'}`}>
            {p.role !== 'user' && <span className="bot"><BotIkon size={22} weight="fill" aria-hidden="true" /></span>}
            <div><span className="sr-only">{p.role === 'user' ? 'Kamu' : 'Laras'}: </span>{p.role === 'user' ? p.content : <Teks isi={p.content} />}</div>
          </div>
        ))}
        {jalan !== null && (
          <div className="pesan laras">
            <span className="bot"><BotIkon size={22} weight="fill" aria-hidden="true" /></span>
            <div>{jalan ? <Teks isi={jalan} /> : <span className="mikir"><i /><i /><i /> Membaca catatanmu</span>}</div>
          </div>
        )}
        {err && <div className="form-error" role="alert"><p>{err}</p><button type="button" className="link" onClick={() => { const n = pesan.findLastIndex((p) => p.role === 'user'); kirim(pesan[n].content, pesan.slice(0, n)) }}>Coba lagi</button></div>}
      </div>

      <form className="tulis" onSubmit={(e) => { e.preventDefault(); kirim(text) }}>
        <div className="tulis-kotak">
          <textarea ref={kotak} rows="1" aria-label="Tulis pertanyaan" placeholder="Tanya soal usahamu" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); kirim(text) } }} />
          <div className="tulis-atur">
            {!model.length ? <span className="mode-statis">Mode statis</span> : <select aria-label="Model" value={pakai} disabled={jalan !== null} onChange={(e) => { const n = Number(e.target.value); setPakai(n); setEffort(model[n]?.effort ?? 'low') }}>
              {model.map((m, i) => <option key={i} value={i}>{m.model}, {AI[m.provider]?.nama}</option>)}<option value={-1}>Mode statis, tanpa AI</option>
            </select>}
            {cfg && <select aria-label="Tingkat berpikir" value={effort} disabled={jalan !== null} onChange={(e) => setEffort(e.target.value)}>{NALAR.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}
            {jalan !== null
              ? <Btn aria-label="Hentikan jawaban" onClick={() => henti.current.abort()}><Stop size={18} weight="fill" aria-hidden="true" /></Btn>
              : <Btn kind="primary" type="submit" aria-label="Kirim" disabled={!text.trim()}><ArrowUp size={20} weight="bold" aria-hidden="true" /></Btn>}
          </div>
        </div>
        <p className="note">{!model.length ? <>Dijawab oleh hitungan LARAS, bukan AI. <a className="link" href="#/pengaturan">Pasang model AI</a> untuk bertanya soal strategi.</> : cfg ? `Ringkasan catatanmu, termasuk nama pelanggan, dikirim ke ${AI[cfg.provider]?.nama}. Nomor telepon tidak ikut. Jawaban AI bisa keliru.` : 'Dihitung di perangkat ini. Tidak ada data yang dikirim.'}</p>
      </form>
    </div>
  )
}
