import { useState } from 'react'
import { useStore } from '../store.jsx'
import { Btn, Field, FormDialog, FormError, Page, Panel, Tag, download } from '../ui.jsx'
import { emptyDb, parseBackup } from '../lib/laras.js'
import { demoDb } from '../lib/demo.js'
import { AI, MODEL, NALAR, pilihModel } from '../lib/ai-providers.js'
import { aiConfig, aiSendiri, hapusAi, saveAi, tesAi } from '../lib/scan.js'
import { USAHA } from '../lib/demo-data.js'
import { BotTelegram } from '../Telegram.jsx'
import { PilihUsaha } from './Welcome.jsx'

function Akun() {
  const { user, keluar } = useStore()
  const [err, setErr] = useState(null)
  const pergi = async (ke) => { const e = await keluar(); setErr(e); if (!e) location.hash = ke }
  return (
    <Panel title="Akun" note={user ? `Masuk sebagai ${user.name}, ${user.email}. Data tersimpan di server.` : 'Mode uji coba. Data hanya ada di browser ini dan tetap ada walau kamu keluar.'}>
      <div className="actions">
        {user ? <Btn onClick={() => pergi('#/masuk')}>Keluar</Btn> : <><Btn kind="primary" onClick={() => pergi('#/daftar')}>Buat akun</Btn><Btn onClick={() => pergi('#/masuk')}>Ke halaman masuk</Btn></>}
      </div>
      <FormError>{err}</FormError>
    </Panel>
  )
}

function KunciAi() {
  const [semua, setSemua] = useState(aiSendiri)
  const [f, setF] = useState({ provider: 'opendesign', key: '', model: MODEL[0][0], effort: 'low' })
  const [daftar, setDaftar] = useState([])
  const [msg, setMsg] = useState(null)
  const [sibuk, setSibuk] = useState(false)
  const p = AI[f.provider]
  const isi = (patch) => { setMsg(null); setF({ ...f, ...patch }) }
  // Kunci penyedia yang sama tidak perlu ditempel dua kali.
  const lama = semua.find((c) => c.provider === f.provider)?.key
  const simpan = async (e) => {
    e.preventDefault()
    const isian = { ...f, key: f.key.trim() || lama || '' }
    if (!isian.key) return setMsg({ bad: true, text: 'Tempel API key dulu.' })
    setSibuk(true)
    try {
      const cfg = await tesAi(isian)
      saveAi(cfg)
      setSemua(aiSendiri())
      setF({ ...f, key: '' })
      setMsg({ text: `${cfg.model} tersimpan. ${cfg.gambar ? 'Bisa untuk membaca foto dan Chat Laras AI.' : 'Model ini tidak bisa melihat gambar, jadi hanya dipakai di Chat Laras AI.'}` })
    } catch (x) { if (x.model) { setDaftar(x.model); setF({ ...isian, model: MODEL.map(([m]) => pilihModel(m, x.model)).find(Boolean) ?? x.model[0] }) } setMsg({ bad: true, text: `Belum disimpan. ${x.message}` }) }
    setSibuk(false)
  }
  const foto = aiConfig()
  return (
    <Panel className="ai" title="Model AI" note="Dipakai untuk membaca foto, Chat Laras AI, dan asisten pelanggan. Boleh menyimpan lebih dari satu.">
      {semua.length > 0 && <ul className="needs model-ai">{semua.map((c) => (
        <li key={c.provider + c.model}><span>{c.model}<small>{AI[c.provider]?.nama}{c.gambar === false ? ', hanya chat' : ''}</small></span>
          {foto?.model === c.model && foto.provider === c.provider ? <Tag>Pembaca foto</Tag> : c.gambar !== false && <button type="button" className="link" onClick={() => { saveAi(c); setSemua(aiSendiri()) }}>Pakai untuk foto</button>}
          <button type="button" className="link" aria-label={`Hapus ${c.model}`} onClick={() => { hapusAi(c); setSemua(aiSendiri()); setMsg(null) }}>Hapus</button></li>
      ))}</ul>}
      <form onSubmit={simpan} className={semua.length ? 'sub' : ''}>
        <div className="form two">
          <Field label="Penyedia"><select value={f.provider} onChange={(e) => { setDaftar([]); isi({ provider: e.target.value, model: MODEL[0][0], key: '' }) }}>{Object.entries(AI).map(([k, v]) => <option key={k} value={k}>{v.nama}</option>)}</select></Field>
          <Field label="API key" hint={lama ? 'Kosongkan untuk memakai kunci yang sudah tersimpan.' : undefined}><input type="password" autoComplete="off" spellCheck="false" value={f.key} onChange={(e) => isi({ key: e.target.value })} /></Field>
          <Field label="Model" hint={daftar.length ? 'Daftar dari akunmu.' : 'Semuanya hemat dan bisa membaca gambar.'}><select value={f.model} onChange={(e) => isi({ model: e.target.value })}>{(daftar.length ? daftar.map((m) => [m, m]) : MODEL).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
          <Field label="Tingkat berpikir"><select value={f.effort} onChange={(e) => isi({ effort: e.target.value })}>{NALAR.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
        </div>
        <div role="status">{msg && <p className={msg.bad ? 'form-error' : 'info'}>{msg.text}</p>}</div>
        <div className="actions gap-top">
          <Btn kind="primary" type="submit" disabled={sibuk}>{sibuk ? 'Mencoba sambungan' : 'Tes dan simpan'}</Btn>
          <a className="link" href={p.kunci} target="_blank" rel="noreferrer">Cara mendapat kunci {p.nama}</a>
        </div>
      </form>
      <p className="note gap-top">Kunci disimpan di browser ini saja dan tidak ikut di cadangan. Saat dipakai, kunci dan isinya diteruskan lewat server LARAS ke {p.nama} tanpa disimpan. Pemakaiannya ditagih {p.nama} ke akunmu.</p>
    </Panel>
  )
}

export default function Settings({ arg }) {
  const { db, run, today, user } = useStore()
  const [f, setF] = useState(db.usaha)
  const [err, setErr] = useState(null)
  const [fileErr, setFileErr] = useState(null)
  const [ask, setAsk] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const backup = () => download(`laras-cadangan-${today}.json`, JSON.stringify(db), 'application/json')
  const pick = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try { const data = parseBackup(await file.text()); setFileErr(null); setAsk({ type: 'pulih', data }) }
    catch (x) { setFileErr(x.message) }
  }
  const isi = `${db.sales.length} nota penjualan, ${db.purchases.length} pembelian, dan ${db.products.length} produk`
  return (
    <Page title="Pengaturan">
      <Panel title="Profil usaha" note="Nama dan lokasi tampil di nota dan laporan.">
        <form onSubmit={(e) => { e.preventDefault(); setErr(run((d) => { if (!f.name.trim()) throw new Error('Nama usaha tidak boleh kosong.'); return { ...d, usaha: { ...f, name: f.name.trim() } } }, 'Profil usaha tersimpan.')) }}>
          <div className="form two">
            <Field label="Nama usaha"><input value={f.name} onChange={set('name')} /></Field>
            <Field label="Lokasi"><input value={f.location} onChange={set('location')} /></Field>
            <Field label="Bidang usaha"><input value={f.category} onChange={set('category')} /></Field>
            <Field label="Bentuk usaha" hint="Dipakai untuk simulasi PPh final."><select value={f.bentuk} onChange={set('bentuk')}><option value="perorangan">Perorangan</option><option value="badan">Badan usaha (CV atau PT)</option></select></Field>
          </div>
          <FormError>{err}</FormError>
          <Btn kind="primary" type="submit">Simpan profil</Btn>
        </form>
      </Panel>
      <Akun />
      <KunciAi />
      <BotTelegram langsung={arg === 'telegram'} />
      <Panel title="Cadangan data" note={user ? 'Salinan seluruh catatanmu dalam satu berkas.' : 'Data hanya ada di browser ini dan hilang bila data situs dihapus. Unduh cadangan secara berkala.'}>
        <div className="actions">
          <Btn kind="primary" onClick={backup}>Unduh cadangan</Btn>
          <label className="btn second file"><input type="file" accept="application/json,.json" onChange={pick} />Pulihkan dari berkas</label>
        </div>
        <FormError>{fileErr}</FormError>
      </Panel>
      <Panel title="Mulai ulang" note={`Saat ini ada ${isi}.`}>
        <h3>Ganti dengan usaha contoh</h3>
        <PilihUsaha onPick={(k) => setAsk({ type: 'contoh', k })} />
        <div className="actions gap-top">
          <Btn kind="danger" onClick={() => setAsk({ type: 'hapus' })}>Hapus semua data</Btn>
        </div>
      </Panel>
      {ask && <FormDialog danger={ask.type !== 'pulih'} onClose={() => setAsk(null)}
        title={{ pulih: 'Ganti dengan isi cadangan?', contoh: `Muat ${USAHA[ask.k]?.usaha.name}?`, hapus: 'Hapus semua data?' }[ask.type]}
        submit={{ pulih: 'Pulihkan data', contoh: 'Muat data contoh', hapus: 'Hapus semua data' }[ask.type]}
        onSave={() => {
          const e = run(() => (ask.type === 'pulih' ? ask.data : ask.type === 'contoh' ? demoDb(today, ask.k) : user ? { ...emptyDb(), usaha: db.usaha } : null), { pulih: 'Data dipulihkan dari cadangan.', contoh: 'Data contoh dimuat.', hapus: 'Semua data dihapus.' }[ask.type])
          if (!e) location.hash = '#/beranda'
          return e
        }}>
        <p>Data yang ada sekarang, {isi}, akan {ask.type === 'hapus' ? 'dihapus' : 'diganti seluruhnya'}. Tindakan ini tidak bisa dibatalkan.</p>
        <Btn onClick={backup}>Unduh cadangan dulu</Btn>
      </FormDialog>}
    </Page>
  )
}
