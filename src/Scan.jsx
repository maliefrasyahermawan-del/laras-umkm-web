import { useState } from 'react'
import { Camera, Sparkle } from '@phosphor-icons/react'
import { useStore } from './store.jsx'
import { Btn, FormError } from './ui.jsx'
import { AI } from './lib/ai-providers.js'
import { aiConfig, bacaBukti, bacaFoto, siapkanFoto } from './lib/scan.js'

/** Pilih atau ambil foto, lalu serahkan hasil bacaannya ke onRead. products diisi bila foto bisa berupa chat pesanan, bukti bila fotonya bukti transfer. */
export function Scan({ bukti, products, contoh, onRead }) {
  const { today, demo } = useStore()
  const cfg = demo ? null : aiConfig()
  const [foto, setFoto] = useState(null)
  const [jalan, setJalan] = useState(null)
  const [err, setErr] = useState(null)
  const [hasil, setHasil] = useState(null)
  const ambil = async (buat) => { setErr(null); setHasil(null); try { setFoto(await buat()) } catch (e) { setErr(e.message) } }
  const baca = async () => {
    setErr(null); setHasil(null); setJalan(0)
    try {
      const r = await (bukti ? bacaBukti : bacaFoto)(foto, { cfg, products, today, onProgress: setJalan })
      if (!bukti && !r.items.length) throw new Error('Belum ada barang yang terbaca. Coba foto yang lebih terang, tegak, dan dekat.')
      setHasil(onRead(r))
    } catch (e) { setErr(e.message) }
    setJalan(null)
  }
  return (
    <div className="form scan">
      <div className="actions">
        <label className="btn second file"><input type="file" accept="image/*" onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) ambil(() => siapkanFoto(f)) }} /><Camera size={18} aria-hidden="true" />{foto ? 'Ganti foto' : 'Ambil atau pilih foto'}</label>
        <Btn onClick={() => ambil(contoh)}>Pakai foto contoh</Btn>
      </div>
      {foto && <div className={`foto ${jalan !== null ? 'dibaca' : ''}`}><img src={foto} alt={bukti ? 'Foto bukti bayar yang akan dibaca' : 'Foto nota yang akan dibaca'} /></div>}
      {foto && <Btn kind="primary" onClick={baca} disabled={jalan !== null}><Sparkle size={18} aria-hidden="true" />{jalan === null ? 'Baca foto ini' : cfg ? 'Sedang dibaca AI' : jalan ? `Membaca ${Math.round(jalan * 100)}%` : 'Menyiapkan pembaca'}</Btn>}
      <FormError>{err}</FormError>
      <div role="status">{hasil && <p className={hasil.bad ? 'alert' : 'info'}>{hasil.text}</p>}</div>
      <p className="note">{cfg ? `Foto dikirim ke ${cfg.nama ?? AI[cfg.provider]?.nama} untuk dibaca${cfg.nama ? '' : ' memakai API key milikmu'}.` : <>Dibaca di perangkat ini, cocok untuk {bukti ? 'tangkapan layar bukti transfer' : 'nota cetak'}. Untuk tulisan tangan, pasang API key di <a className="link" href="#/pengaturan">Pengaturan</a>.</>}</p>
    </div>
  )
}
