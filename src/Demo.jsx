import { useEffect, useRef, useState } from 'react'
import { MonitorPlay } from '@phosphor-icons/react'
import { useStore } from './store.jsx'
import { Btn, Dialog, FormError } from './ui.jsx'
import { Awan, cari } from './Tour.jsx'
import { ADEGAN, lamaBaca } from './lib/adegan.js'
import { daftarAi } from './lib/scan.js'
import { botKu } from './lib/telegram.js'

const KANAL = 'laras-demo'
/** Dibuka oleh rekam-video.ps1, jadi tombol OBS di naskah berlaku. */
const REKAM = location.search === '?rekam'
const jeda = (ms) => new Promise((r) => setTimeout(r, ms))
const TOTAL = ADEGAN.reduce((s, a) => s + lamaBaca(a), 0)
const jam = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

/** Satu tombol: naskah terbuka di jendela lain, demo bersiap di jendela ini. */
export function PutarDemo({ kind = 'primary', className }) {
  const { mulaiDemo } = useStore()
  const [buka, setBuka] = useState(false)
  const [err, setErr] = useState(null)
  const mulai = (auto) => {
    const g = mulaiDemo(auto)
    if (g) return setErr(g)
    setBuka(false)
    window.open('#/naskah', 'naskah-laras', 'popup,width=560,height=760')
  }
  return (
    <>
      <Btn kind={kind} className={className} onClick={() => setBuka(true)}><MonitorPlay size={20} aria-hidden="true" />Putar demo 3 menit</Btn>
      {buka && <Dialog title="Putar demo semua fitur" onClose={() => setBuka(false)}>
        <p>Demo memakai data contoh sementara. Catatanmu tidak disentuh dan kembali seperti semula setelah selesai.</p>
        <p>{botKu()?.chat ? 'Adegan tagihan dan asisten mengirim pesan sungguhan ke Telegram-mu.' : 'Bot Telegram belum tersambung, jadi adegan tagihan hanya menampilkan contoh pesan.'} {daftarAi().length ? `Adegan chat dijawab ${daftarAi()[0].model} memakai kuncimu.` : 'Model AI belum dipasang, jadi adegan chat dijawab mode statis.'} Atur di <a className="link" href="#/pengaturan">Pengaturan</a>.</p>
        <ul className="pilih">
          <li><button type="button" onClick={() => mulai(false)}><b>Aku tekan Lanjutkan</b><small>Setiap ditekan, satu adegan berjalan sendiri. Cocok sambil membaca naskah.</small></button></li>
          <li><button type="button" onClick={() => mulai(true)}><b>Jalan otomatis sampai habis</b><small>Pindah adegan mengikuti lama membaca, sekitar {jam(TOTAL * 1000)}.</small></button></li>
        </ul>
        <p className="note">Naskah terbuka di jendela terpisah supaya tidak ikut terekam. Taruh di sampingnya, jangan menutupi jendela ini.</p>
        <FormError>{err}</FormError>
      </Dialog>}
    </>
  )
}

/* ---------- Pemutar ---------- */

const isian = (el) => (el.matches('input, textarea, select') ? el : el.querySelector('input, textarea, select'))
/** React hanya mendengar perubahan yang lewat setter asli elemennya. */
function tulis(el, v) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v)
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
}

export function Demo() {
  const { demo } = useStore()
  return demo ? <Pemutar key={demo.id} auto={demo.auto} /> : null
}

function Pemutar({ auto }) {
  const { kosongkanDemo, stopDemo } = useStore()
  const [n, setN] = useState(-1)
  const [lihat, setLihat] = useState({ sel: null, teks: '' })
  const [jalan, setJalan] = useState(false)
  const [antre, setAntre] = useState(false)
  const waktu = useRef({ mulai: null, adegan: null })
  const kursor = useRef(null)
  const kirim = useRef(null)
  const akhir = n === ADEGAN.length - 1

  const ke = (i) => {
    waktu.current = { mulai: waktu.current.mulai ?? Date.now(), adegan: Date.now() }
    setAntre(false)
    setJalan(true)
    setN(i)
  }
  // Ditekan saat adegan masih berjalan: adegannya diselesaikan dulu supaya datanya lengkap.
  const lanjut = () => (jalan ? setAntre(!akhir) : akhir ? stopDemo() : ke(n + 1))
  const kembali = () => !jalan && n > 0 && ke(n - 1)

  useEffect(() => {
    if (n < 0) return
    let batal = false
    const cek = () => { if (batal) throw new Error('batal') }
    const tidur = async (ms) => { await jeda(ms); cek() }
    const tunggu = async (sel, ms = 6000) => { const t = Date.now() + ms; let el; while (!(el = cari(sel)) && Date.now() < t) await tidur(80); if (!el) throw new Error(`Elemen demo tidak ditemukan: ${sel}`); return el }
    const arah = async (sel, teks) => {
      const el = await tunggu(sel)
      setLihat((l) => ({ sel, teks: teks ?? l.teks }))
      const { top, bottom, height } = el.getBoundingClientRect()
      if (top < 70 || bottom > innerHeight - 20) { el.scrollIntoView({ block: height > innerHeight * .7 ? 'start' : 'center', behavior: 'smooth' }); await tidur(520) }
      return el
    }
    const sorong = async (el, x = .5) => {
      const r = el.getBoundingClientRect()
      kursor.current.style.transform = `translate(${r.left + r.width * x}px, ${Math.min(innerHeight - 20, r.top + Math.min(r.height / 2, 60))}px)`
      await tidur(620)
    }
    const ketuk = async () => { const k = kursor.current; k.classList.remove('ketuk'); void k.offsetWidth; k.classList.add('ketuk'); await tidur(180) }
    const pindah = async (rute) => { if (location.hash !== `#/${rute}`) location.hash = `#/${rute}`; scrollTo(0, 0); await tidur(350) }
    const AKSI = {
      mulai: async () => { kosongkanDemo(); await tidur(200) },
      ke: pindah,
      menu: async (rute, teks) => {
        const sel = `a[href="#/${rute}"]`
        if (cari(sel) && location.hash !== `#/${rute}`) { await sorong(await arah(sel, teks)); await ketuk() }
        await pindah(rute)
      },
      tunjuk: async (sel, teks, ms) => { await sorong(await arah(sel, teks), .85); await tidur(ms) },
      klik: async (sel, teks) => { await sorong(await arah(sel, teks)); await ketuk(); (await tunggu(sel)).click(); await tidur(550) },
      isi: async (sel, v, teks) => { const el = await arah(sel, teks); await sorong(el); await ketuk(); tulis(isian(el), v); await tidur(500) },
      ketik: async (sel, v, teks) => {
        const el = isian(await arah(sel, teks))
        await sorong(el, .3); await ketuk()
        for (let i = 1; i <= v.length; i++) { tulis(el, v.slice(0, i)); await tidur(55) }
        await tidur(400)
      },
      geser: async (sel, v, teks) => {
        const el = isian(await arah(sel, teks))
        const dari = Number(el.value), { min, max } = el
        const letak = (x) => (x - min) / (max - min)
        await sorong(el, letak(dari)); await ketuk()
        for (let i = 1; i <= 24; i++) {
          const x = dari + (v - dari) * (i / 24), r = el.getBoundingClientRect()
          tulis(el, String(Math.round(x)))
          kursor.current.style.transform = `translate(${r.left + r.width * letak(x)}px, ${r.top + r.height / 2}px)`
          await tidur(55)
        }
        await tidur(1200)
      },
      tunggu,
      // Dialog cetak browser menghentikan halaman, jadi yang ditampilkan kertas yang sama persis dengan hasil cetaknya.
      kertas: async (sel, teks) => {
        await sorong(await arah(sel, teks)); await ketuk()
        document.body.classList.add('pratinjau')
        setLihat({ sel: '.cetak table', teks: 'Hasilnya, siap diberikan ke siapa saja.' })
        await tidur(1600)
        cari('.cetak').scrollTo({ top: 9999, behavior: 'smooth' })
        setLihat({ sel: '.cetak footer', teks: 'Lengkap dengan arus kas dan ringkasannya.' })
        await tidur(1800)
      },
    }
    ;(async () => {
      try { for (const [nama, ...isi] of ADEGAN[n].aksi) await AKSI[nama](...isi) }
      catch (e) { if (batal) return; console.error(e) }
      setJalan(false)
    })()
    return () => { batal = true; document.body.classList.remove('pratinjau') }
  }, [n, kosongkanDemo])

  useEffect(() => {
    if (jalan || n < 0) return
    if (antre) { lanjut(); return }
    if (!auto || akhir) return
    const t = setTimeout(lanjut, Math.max(0, waktu.current.adegan + lamaBaca(ADEGAN[n]) * 1000 - Date.now()))
    return () => clearTimeout(t)
  }, [jalan, antre, n])

  useEffect(() => {
    const kanal = new BroadcastChannel(KANAL)
    const kabar = () => kanal.postMessage({ n, jalan, antre, auto, ...waktu.current })
    const perintah = { lanjut, kembali, stop: stopDemo, halo: kabar }
    kanal.onmessage = (e) => Object.hasOwn(perintah, e.data) && perintah[e.data]()
    const tombol = (e) => {
      const p = { ' ': 'lanjut', ArrowRight: 'lanjut', PageDown: 'lanjut', ArrowLeft: 'kembali', PageUp: 'kembali', Escape: 'stop' }[e.key]
      if (!p) return
      e.preventDefault(); e.stopPropagation()
      if (!e.repeat) perintah[p]()
    }
    addEventListener('keydown', tombol, true)
    kabar()
    return () => { removeEventListener('keydown', tombol, true); kanal.close() }
  })
  useEffect(() => { kirim.current = new BroadcastChannel(KANAL); return () => { kirim.current.postMessage({ selesai: true }); kirim.current.close() } }, [])

  return (
    <div className="tour demo siap no-print">
      <Awan sel={lihat.sel} label="Demo LARAS" kunci={`${n}${lihat.teks}`}>
        <p aria-live="polite">{n < 0 ? 'Mulai rekam layarmu, lalu tekan Lanjutkan.' : lihat.teks}</p>
        <div className="awan-kaki">
          <small>{n < 0 ? 'Siap' : `${n + 1} dari ${ADEGAN.length}`}</small>
          {n < 0 && <Btn onClick={stopDemo}>Batal</Btn>}
          <Btn kind="primary" onClick={lanjut} disabled={antre}>{antre ? 'Sebentar' : akhir && !jalan ? 'Selesai' : 'Lanjutkan'}</Btn>
        </div>
      </Awan>
      <svg className={`kursor ${n < 0 ? 'sembunyi' : ''}`} ref={kursor} width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="4" cy="4" r="4" /><path d="M3 3l19 8-8 3-3 8z" /></svg>
    </div>
  )
}

/* ---------- Jendela naskah ---------- */

export function Naskah() {
  const [d, setD] = useState(null)
  const [kini, setKini] = useState(0)
  const kanal = useRef(null)
  useEffect(() => {
    document.title = 'Naskah video LARAS'
    const k = (kanal.current = new BroadcastChannel(KANAL))
    k.onmessage = (e) => typeof e.data === 'object' && setD(e.data.selesai ? null : e.data)
    k.postMessage('halo')
    const t = setInterval(() => setKini(Date.now()), 250)
    const tombol = (e) => {
      const p = { ' ': 'lanjut', ArrowRight: 'lanjut', PageDown: 'lanjut', ArrowLeft: 'kembali', PageUp: 'kembali' }[e.key]
      if (p) { e.preventDefault(); if (!e.repeat) k.postMessage(p) }
    }
    addEventListener('keydown', tombol)
    return () => { clearInterval(t); removeEventListener('keydown', tombol); k.close() }
  }, [])
  const a = ADEGAN[d?.n]
  const lalu = d?.mulai ? Math.max(0, kini - d.mulai) : 0
  const lama = a ? Math.max(0, kini - d.adegan) / 1000 : 0
  return (
    <main className="naskah">
      <header>
        <b className={lalu > 170000 ? 'bad' : ''}>{jam(lalu)}<small> dari 3:00</small></b>
        {d && <div className="actions"><Btn onClick={() => kanal.current.postMessage('kembali')} disabled={d.jalan || d.n < 1}>Kembali</Btn><Btn kind="primary" onClick={() => kanal.current.postMessage('lanjut')} disabled={d.antre}>{d.antre ? 'Sebentar' : d.n < 0 ? 'Mulai' : d.n === ADEGAN.length - 1 && !d.jalan ? 'Selesai' : 'Lanjutkan'}</Btn></div>}
      </header>
      {a ? <section aria-live="polite">
        <h1>{d.n + 1}. {a.judul}</h1>
        <div className="split" aria-hidden="true"><span style={{ width: `${Math.min(100, (lama / lamaBaca(a)) * 100)}%` }} /></div>
        {REKAM && a.tombol && <p className="alert"><b>{a.tombol}</b></p>}
        <p className="baca">{a.naskah}</p>
        <p className="note">{d.jalan ? 'Layar masih bergerak.' : d.auto ? 'Pindah sendiri setelah waktunya habis.' : 'Layar selesai. Tekan Lanjutkan kalau kamu sudah selesai membaca.'}</p>
        {ADEGAN[d.n + 1] && <p className="nanti"><b>Berikutnya, {ADEGAN[d.n + 1].judul}</b>{ADEGAN[d.n + 1].naskah}</p>}
      </section> : <section>
        <h1>{d ? 'Siap merekam' : 'Naskah video LARAS'}</h1>
        <p>{d ? 'Rekam jendela LARAS saja. Setelah rekaman berjalan, tekan Mulai atau spasi.' : 'Demo belum berjalan. Tekan Putar demo 3 menit di jendela LARAS.'}</p>
        <ol>{ADEGAN.map((x) => <li key={x.judul}><b>{x.judul}</b><small>{lamaBaca(x)} detik</small><p>{x.naskah}</p></li>)}</ol>
      </section>}
    </main>
  )
}
