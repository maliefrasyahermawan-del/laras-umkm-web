import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X } from '@phosphor-icons/react'
import { Btn, Dialog } from './ui.jsx'
import { TOURS } from './lib/tours.js'

/** sel boleh "css|Teks" untuk memilih elemen yang isinya diawali teks itu. */
const terlihat = (sel) => {
  const [css, teks = ''] = sel.split('|')
  return [...document.querySelectorAll(css)].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.textContent.trim().startsWith(teks))
}
export const cari = (sel) => terlihat(sel) ?? (sel.startsWith('a[href') ? terlihat('.bottom button') : undefined)

export function PilihPanduan({ onPick, onClose }) {
  return (
    <Dialog title="Mau dipandu yang mana?" onClose={onClose}>
      <ul className="pilih">{Object.entries(TOURS).map(([k, t]) => <li key={k}><button type="button" onClick={() => onPick(k)}><b>{t.judul}</b><small>{t.isi}</small></button></li>)}</ul>
    </Dialog>
  )
}

/** Balon awan dan bingkai sorot yang terus mengikuti elemen sel. Dipakai panduan dan demo video. */
export function Awan({ sel, label, kunci, children }) {
  const balon = useRef(null)
  const sorot = useRef(null)
  const [siap, setSiap] = useState(false)

  // Elemen bisa bergeser saat halaman dimuat, digulir, atau sidebar bergerak, jadi posisinya diikuti tiap bingkai.
  useLayoutEffect(() => {
    let id
    let lama = ''
    const ikuti = () => {
      const b = balon.current
      const r = sel && cari(sel)?.getBoundingClientRect()
      const { innerWidth: W, innerHeight: H } = window
      const w = b.offsetWidth
      const h = b.offsetHeight
      const batas = (v, min, max) => Math.max(min, Math.min(max, v))
      let x = (W - w) / 2, y = (H - h) / 2, arah = 'tanpa', kx = 0, ky = 0
      if (r) {
        const atas = batas(r.top, 0, H), bawah = batas(r.bottom, 0, H)
        const tengahX = (Math.max(0, r.left) + Math.min(W, r.right)) / 2, tengahY = (atas + bawah) / 2
        if (r.right + w + 60 < W) { arah = 'kiri'; x = r.right + 44; y = batas(tengahY - h / 2, 20, H - h - 20) }
        else if (bawah + h + 60 < H) { arah = 'atas'; x = batas(tengahX - w / 2, 20, W - w - 20); y = bawah + 44 }
        else if (atas - h - 60 > 0) { arah = 'bawah'; x = batas(tengahX - w / 2, 20, W - w - 20); y = atas - h - 44 }
        else if (r.left - w - 60 > 0) { arah = 'kanan'; x = r.left - w - 44; y = batas(tengahY - h / 2, 20, H - h - 20) }
        else { x = batas(tengahX - w / 2, 20, W - w - 20); y = H - h - 90 }
        kx = batas(tengahX - x, 34, w - 34); ky = batas(tengahY - y, 26, h - 26)
      }
      const baru = [x, y, arah, kx, ky, r?.left, r?.top, r?.width, r?.height].join()
      if (baru !== lama) {
        lama = baru
        b.dataset.arah = arah
        b.style.transform = `translate(${x}px, ${y}px)`
        b.style.setProperty('--kx', `${kx}px`)
        b.style.setProperty('--ky', `${ky}px`)
        Object.assign(sorot.current.style, r ? { opacity: 1, left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` } : { opacity: 0 })
        setSiap(true)
      }
      id = requestAnimationFrame(ikuti)
    }
    ikuti()
    return () => cancelAnimationFrame(id)
  }, [sel])

  return (
    <div className={siap ? 'terlihat' : ''}>
      <div className="sorot" ref={sorot} />
      <section className="awan" ref={balon} role="dialog" aria-label={label}>
        <span className="gumpal" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
        <span className="ekor" aria-hidden="true"><i /><i /></span>
        <div className="awan-isi" key={kunci}>{children}</div>
      </section>
    </div>
  )
}

/** Balon awan yang menunjuk satu elemen per langkah. Halaman tetap bisa dipakai selama panduan berjalan. */
export function Tour({ tour, n, setN, onStop }) {
  const { judul, langkah } = TOURS[tour]
  const [rute, sel, teks] = langkah[n]
  const lanjut = useRef(null)
  const akhir = n === langkah.length - 1
  const maju = () => (akhir ? onStop() : setN(n + 1))

  useEffect(() => { if (location.hash !== `#/${rute}`) location.hash = `#/${rute}` }, [rute, n])
  useEffect(() => {
    const t = setTimeout(() => { cari(sel)?.scrollIntoView({ block: 'center' }); lanjut.current?.focus({ preventScroll: true }) }, 80)
    return () => clearTimeout(t)
  }, [sel, n])
  useEffect(() => {
    const klik = (e) => { if (cari(sel)?.contains(e.target) && sel.startsWith('a[href')) maju() }
    const tombol = (e) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onStop()
    document.addEventListener('click', klik)
    addEventListener('keydown', tombol)
    return () => { document.removeEventListener('click', klik); removeEventListener('keydown', tombol) }
  })

  return (
    <div className="tour no-print">
      <Awan sel={sel} label={`Mode panduan, ${judul}`} kunci={n}>
        <p aria-live="polite">{teks}</p>
        <div className="awan-kaki">
          <small>{n + 1} dari {langkah.length}</small>
          {n > 0 && <Btn onClick={() => setN(n - 1)}>Kembali</Btn>}
          <button type="button" className="btn primary" ref={lanjut} onClick={maju}>{akhir ? 'Selesai' : 'Lanjut'}</button>
        </div>
      </Awan>
    </div>
  )
}

export const ModePanduan = ({ tour, n, onStop }) => (
  <div className="mode"><span><b>Mode panduan</b><small>{TOURS[tour].judul}, {n + 1} dari {TOURS[tour].langkah.length}</small></span><button type="button" className="icon-btn" aria-label="Hentikan panduan" onClick={onStop}><X size={18} /></button></div>
)
