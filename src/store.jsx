import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { parseBackup } from './lib/laras.js'
import { bawaan } from './lib/bawaan.js'
import { today as now } from './lib/format.js'

const KEY = 'laras_web_v2'
const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

/** Data mode uji coba, hanya di browser ini. */
function local() {
  let raw = null
  try {
    raw = localStorage.getItem(KEY)
    return { db: raw ? parseBackup(raw) : null, broken: null }
  } catch {
    return { db: null, broken: raw }
  }
}

async function api(method, path, body) {
  let r
  try {
    r = await fetch(`api/${path}`, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
  } catch { throw new Error('Tidak bisa menghubungi server. Periksa koneksi internetmu.') }
  const j = await r.json().catch(() => null)
  if (!r.ok || !j) throw Object.assign(new Error(j?.error ?? 'Server tidak menjawab dengan benar. Coba lagi sebentar.'), { status: r.status })
  return j
}

export function StoreProvider({ children }) {
  // akun: null = masih memeriksa server, false = alamat ini tidak punya server akun.
  const [s, setS] = useState({ db: null, broken: null, user: null, akun: null })
  const [sync, setSync] = useState('tersimpan')
  const [toast, setToast] = useState(null)
  const ref = useRef(null)
  const srv = useRef({ user: null, rev: 0, kotor: false, sibuk: false })
  // Terisi selama demo video: keadaan asli yang dikembalikan saat demo selesai.
  const asli = useRef(null)
  const today = now()

  const pakai = useCallback((next) => { ref.current = next.db; setS(next) }, [])
  const pakaiAkun = useCallback((r) => {
    Object.assign(srv.current, { user: r.user, rev: r.rev, kotor: false })
    setSync('tersimpan')
    pakai({ db: r.data, broken: null, user: r.user, akun: true })
  }, [pakai])

  useEffect(() => {
    api('GET', 'me').catch(() => ({ akun: false })).then((r) => { Object.assign(bawaan, r.bawaan); return r }).then((r) => (r.user ? pakaiAkun(r) : pakai({ ...local(), user: null, akun: r.akun })))
  }, [pakai, pakaiAkun])

  /** Kirim perubahan ke server satu per satu. Yang gagal dicoba lagi, tidak pernah dibuang diam-diam. */
  const kirim = useCallback(async () => {
    const v = srv.current
    if (v.sibuk || !v.user) return
    v.sibuk = true
    while (v.kotor && v.user) {
      v.kotor = false
      setSync('menyimpan')
      try {
        v.rev = (await api('PUT', 'data', { data: ref.current, rev: v.rev })).rev
        setSync(v.kotor ? 'menyimpan' : 'tersimpan')
      } catch (e) {
        v.kotor = true
        setSync(e.status === 409 ? 'bentrok' : e.status === 401 ? 'habis' : 'gagal')
        if (e.status !== 409 && e.status !== 401) setTimeout(kirim, 5000)
        break
      }
    }
    v.sibuk = false
  }, [])

  const commit = useCallback((next) => {
    // Demo hanya di memori, tidak pernah ditulis ke browser atau server.
    if (asli.current) { ref.current = next; setS((x) => ({ ...x, db: next })); return }
    if (srv.current.user) {
      srv.current.kotor = true
      ref.current = next
      setS((x) => ({ ...x, db: next }))
      kirim()
      return
    }
    try {
      if (next) localStorage.setItem(KEY, JSON.stringify(next))
      else localStorage.removeItem(KEY)
    } catch {
      throw new Error('Browser menolak menyimpan data. Kosongkan ruang penyimpanan atau keluar dari mode penyamaran, lalu coba lagi.')
    }
    ref.current = next
    setS((x) => ({ ...x, db: next, broken: null }))
  }, [kirim])

  /** Jalankan perintah bisnis. Mengembalikan pesan galat, atau null bila tersimpan. */
  const run = useCallback((command, message) => {
    try {
      commit(command(ref.current))
      if (message) setToast({ message, at: Date.now() })
      return null
    } catch (e) {
      return e.message
    }
  }, [commit])

  /** Masuk atau daftar. path: 'login' atau 'register'. */
  const masuk = useCallback(async (path, body) => {
    try { pakaiAkun(await api('POST', path, body)); return null } catch (e) { return e.message }
  }, [pakaiAkun])
  /** Keluar ke halaman masuk. Data uji coba tetap ada di browser. */
  const keluar = useCallback(async () => {
    const v = srv.current
    if (v.user) {
      if (v.kotor || v.sibuk) return 'Perubahan terakhir belum tersimpan. Tunggu sebentar lalu coba lagi.'
      try { await api('POST', 'logout') } catch (e) { return e.message }
      v.user = null
    }
    pakai({ db: null, broken: null, user: null, akun: s.akun })
    return null
  }, [pakai, s.akun])
  const lanjutCoba = useCallback(() => pakai({ ...local(), user: null, akun: s.akun }), [pakai, s.akun])
  const muatUlang = useCallback(async () => { try { const r = await api('GET', 'me'); if (r.user) pakaiAkun(r); else { srv.current.user = null; pakai({ db: null, broken: null, user: null, akun: true }) } } catch { setSync('gagal') } }, [pakai, pakaiAkun])

  const kosongkanDemo = useCallback(() => {
    ref.current = null
    setS((x) => ({ ...x, db: null, broken: null, user: null }))
    location.hash = '#/masuk'
  }, [])
  const mulaiDemo = (auto) => {
    if (srv.current.kotor || srv.current.sibuk) return 'Perubahan terakhir belum tersimpan. Tunggu sebentar lalu coba lagi.'
    asli.current = { s, hash: location.hash }
    setS((x) => ({ ...x, demo: { id: Date.now(), auto } }))
    kosongkanDemo()
    return null
  }
  const stopDemo = () => {
    const { s: lama, hash } = asli.current
    asli.current = null
    setToast(null)
    pakai(lama)
    location.hash = hash
  }

  useEffect(() => {
    // Tab lain mengubah data uji coba: ikuti, supaya dua tab tidak saling menimpa.
    const ikut = (e) => { if (!asli.current && !srv.current.user && ref.current && (e.key === KEY || e.key === null)) { const l = local(); ref.current = l.db; setS((x) => ({ ...x, ...l })) } }
    const tahan = (e) => { if (srv.current.user && (srv.current.kotor || srv.current.sibuk)) e.preventDefault() }
    addEventListener('storage', ikut)
    addEventListener('beforeunload', tahan)
    return () => { removeEventListener('storage', ikut); removeEventListener('beforeunload', tahan) }
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(t)
  }, [toast])

  return (
    <Ctx.Provider value={{ ...s, sync, run, today, getDb: () => ref.current, masuk, keluar, lanjutCoba, muatUlang, mulaiDemo, kosongkanDemo, stopDemo, adaCoba: () => (asli.current ? null : local().db) }}>
      {children}
      <div className="toast-area" role="status">{toast && <div className="toast" key={toast.at}>{toast.message}</div>}</div>
    </Ctx.Provider>
  )
}
