/**
 * Backend LARAS: akun, penyimpanan data usaha, dan penghubung ke penyedia AI.
 * Satu fungsi dipakai di dua tempat: server Vite saat di laptop, dan fungsi Vercel saat online.
 */
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import pg from 'pg'
import { parseBackup } from '../src/lib/laras.js'
import { AI } from '../src/lib/ai-providers.js'
import { aiBawaan, berizin, cari, dalamKuota, kirimPesan, modelBawaan, namaBot, pengunjung, pesan, pesanSah } from './layanan.js'

const scrypt = promisify(scryptCb)
const HARI = 30
const MAX_BODY = 4_000_000
let pool
const q = async (text, values) => (await (pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 })).query(text, values)).rows

class Tolak extends Error { constructor(status, message) { super(message); this.status = status } }
const tolak = (status, message) => { throw new Tolak(status, message) }
const sha = (s) => createHash('sha256').update(s).digest('hex')

async function hash(sandi, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${(await scrypt(sandi, salt, 64)).toString('hex')}`
}
async function cocok(sandi, simpan) {
  const [salt, h] = simpan.split(':')
  return timingSafeEqual(Buffer.from(h, 'hex'), await scrypt(sandi, salt, 64))
}
const PALSU = await hash('bukan sandi siapa pun')

const cookie = (req, value, umur) => `laras_sesi=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${umur}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`
const token = (req) => /(?:^|; )laras_sesi=([a-f0-9]{64})/.exec(req.headers.cookie ?? '')?.[1]

async function masukkan(req, res, id) {
  const t = randomBytes(32).toString('hex')
  await q('delete from sessions where expires_at < now()')
  await q(`insert into sessions values ($1, $2, now() + interval '${HARI} days')`, [sha(t), id])
  res.setHeader('Set-Cookie', cookie(req, t, HARI * 86400))
}
async function user(req) {
  const t = token(req)
  return t ? (await q('select u.id, u.name, u.email from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [sha(t)]))[0] : undefined
}
const wajib = async (req) => (await user(req)) ?? tolak(401, 'Sesi berakhir. Masuk lagi untuk melanjutkan.')

async function baca(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body // Vercel sudah mengurainya
  const bagian = []
  let n = 0
  for await (const b of req) { if ((n += b.length) > MAX_BODY) tolak(413, 'Data terlalu besar.'); bagian.push(b) }
  try { return JSON.parse(Buffer.concat(bagian).toString() || '{}') } catch { return tolak(400, 'Permintaan tidak bisa dibaca.') }
}
const buku = (data) => {
  if (data === null) return null
  try { return parseBackup(JSON.stringify(data)) } catch (e) { return tolak(400, e.message) }
}
const teks = (v) => (typeof v === 'string' ? v.trim() : '')

const RUTE = {
  'GET me': async (req) => {
    const [model, bot] = await Promise.all([aiBawaan() && modelBawaan(), namaBot()])
    const bawaan = { ai: model && { model, nama: AI[aiBawaan().provider]?.nama }, bot }
    if (!process.env.DATABASE_URL) return { akun: false, bawaan }
    const u = await user(req)
    if (!u) return { akun: true, user: null, bawaan }
    const [b] = await q('select data, rev from books where user_id = $1', [u.id])
    return { akun: true, user: { name: u.name, email: u.email }, data: b?.data ?? null, rev: b?.rev ?? 0, bawaan }
  },
  'POST register': async (req, res) => {
    const b = await baca(req)
    const email = teks(b.email).toLowerCase()
    const name = teks(b.name)
    if (!name || name.length > 80) tolak(400, 'Isi namamu, maksimal 80 huruf.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) tolak(400, 'Alamat email belum benar.')
    if (typeof b.sandi !== 'string' || b.sandi.length < 8 || b.sandi.length > 200) tolak(400, 'Kata sandi minimal 8 karakter.')
    const data = buku(b.data) ?? tolak(400, 'Data usaha belum lengkap.')
    // Akun dan bukunya dibuat dalam satu perintah, jadi tidak ada akun tanpa buku.
    const [u] = await q(`with u as (insert into users (name, email, pass) values ($1, $2, $3) on conflict (email) do nothing returning id)
      insert into books (user_id, data) select id, $4 from u returning user_id as id`, [name, email, await hash(b.sandi), JSON.stringify(data)])
    if (!u) tolak(409, 'Email ini sudah terdaftar. Masuk saja dengan kata sandinya.')
    await masukkan(req, res, u.id)
    return RUTE_ME(name, email, data, 1)
  },
  'POST login': async (req, res) => {
    const b = await baca(req)
    const [u] = await q('select *, locked_until > now() as kunci from users where email = $1', [teks(b.email).toLowerCase()])
    if (u?.kunci) tolak(429, 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.')
    const ok = await cocok(String(b.sandi ?? '').slice(0, 200), u?.pass ?? PALSU)
    if (!u || !ok) {
      if (u) await q(`update users set fails = case when fails >= 4 then 0 else fails + 1 end, locked_until = case when fails >= 4 then now() + interval '10 minutes' end where id = $1`, [u.id])
      tolak(401, 'Email atau kata sandi salah.')
    }
    await q('update users set fails = 0, locked_until = null where id = $1', [u.id])
    await masukkan(req, res, u.id)
    const [k] = await q('select data, rev from books where user_id = $1', [u.id])
    return RUTE_ME(u.name, u.email, k?.data ?? null, k?.rev ?? 0)
  },
  'POST logout': async (req, res) => {
    if (token(req)) await q('delete from sessions where token_hash = $1', [sha(token(req))])
    res.setHeader('Set-Cookie', cookie(req, '', 0))
    return {}
  },
  'PUT data': async (req) => {
    const u = await wajib(req)
    const b = await baca(req)
    const [k] = await q('update books set data = $2, rev = rev + 1, updated_at = now() where user_id = $1 and rev = $3 returning rev', [u.id, JSON.stringify(buku(b.data)), Number(b.rev) || 0])
    if (!k) tolak(409, 'Data ini sudah diubah dari perangkat lain.')
    return { rev: k.rev }
  },
  /** Meneruskan permintaan ke penyedia AI memakai kunci milik pengguna, atau kunci server bila provider 'laras'. Kunci tidak disimpan dan tidak dicatat. */
  'POST ai': async (req, res) => {
    let b = await baca(req)
    const bersama = b.provider === 'laras'
    if (bersama) {
      const a = aiBawaan() ?? tolak(503, 'Asisten AI belum aktif di server ini.')
      if (b.daftar || !pesanSah(b.messages)) tolak(400, 'Permintaan ke asisten AI tidak bisa diproses.')
      if (!await dalamKuota(q, `ai ${pengunjung(req)}`, 100) || !await dalamKuota(q, 'ai semua', Number(process.env.LARAS_AI_HARIAN) || 500)) tolak(429, 'Jatah asisten AI hari ini sudah habis. Pilih Mode statis atau coba lagi besok.')
      const model = await modelBawaan()
      b = { ...a, model: model.includes(b.model) ? b.model : model[0], effort: 'low', messages: b.messages, stream: b.stream }
    }
    const p = Object.hasOwn(AI, b.provider ?? '') ? AI[b.provider] : tolak(400, 'Penyedia AI tidak dikenal.')
    const key = teks(b.key)
    if (!/^[\x21-\x7e]{8,400}$/.test(key)) tolak(400, 'API key belum benar.')
    const daftar = b.daftar === true
    const effort = ['low', 'medium', 'high'].includes(b.effort) ? { reasoning_effort: b.effort } : {}
    const putus = new AbortController()
    res.on('close', () => putus.abort())
    const alir = b.stream === true && !daftar
    let r
    try {
      r = await fetch(daftar ? p.daftar ?? `${p.url}/models` : `${p.url}/chat/completions`, {
        method: daftar ? 'GET' : 'POST', signal: AbortSignal.any([putus.signal, AbortSignal.timeout(55_000)]),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, ...(p.sesi ? { [p.sesi]: randomBytes(16).toString('hex') } : {}) },
        ...(daftar ? {} : { body: JSON.stringify({ model: teks(b.model), messages: b.messages, max_tokens: bersama ? 2000 : 4000, ...effort, ...(alir && { stream: true }) }) }),
      })
    } catch { tolak(504, `${p.nama} tidak menjawab. Coba lagi sebentar.`) }
    if (alir && r.ok && r.headers.get('content-type')?.includes('event-stream')) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' })
      try { for await (const x of r.body) res.write(x) } catch { if (!putus.signal.aborted) res.write(`\n\ndata: ${JSON.stringify({ error: { message: `${p.nama} berhenti menjawab.` } })}\n\n`) }
      return void res.end()
    }
    const j = await r.json().catch(() => null)
    if (!r.ok && bersama) {
      console.error('AI bawaan', r.status)
      tolak(502, 'Asisten AI sedang tidak tersedia. Pilih Mode statis atau coba lagi nanti.')
    }
    if (!r.ok) {
      const pesan = teks(j?.error?.message).slice(0, 200)
      tolak(r.status === 401 || r.status === 403 ? 400 : 502, r.status === 401 || r.status === 403 ? `${p.nama} menolak API key ini.${pesan ? ` ${pesan}` : ''}` : `${p.nama} gagal menjawab (${r.status}).${pesan ? ` ${pesan}` : ''}`)
    }
    if (daftar) return { model: (Array.isArray(j?.data) ? j.data : []).map((m) => String(m.id)).slice(0, 500) }
    const isi = j?.choices?.[0]?.message?.content
    return { text: Array.isArray(isi) ? isi.map((x) => x.text ?? '').join('') : String(isi ?? '') }
  },
  /** Bot Telegram bawaan. Hanya melayani chat yang dihubungkan lewat kode acak dari LARAS. */
  'POST telegram': async (req) => {
    const b = await baca(req)
    if (!process.env.LARAS_BOT_TOKEN) tolak(503, 'Bot Telegram belum aktif di server ini.')
    try {
      if (b.aksi === 'cari') return { chat: /^[a-f0-9]{32}$/.test(b.kode ?? '') ? await cari(b.kode) : tolak(400, 'Kode belum benar.') }
      if (b.aksi === 'pesan') return { pesan: Array.isArray(b.chats) ? await pesan(b.chats.slice(0, 500)) : [] }
      if (b.aksi !== 'kirim') tolak(400, 'Permintaan bot tidak dikenal.')
      if (!berizin(b.chat)) tolak(403, 'Telegram ini belum terhubung. Hubungkan lagi lewat tautan Start.')
      const isi = teks(b.teks)
      if (!isi || isi.length > 4000) tolak(400, 'Pesan harus diisi, maksimal 4.000 huruf.')
      if (!await dalamKuota(q, `bot ${pengunjung(req)}`, 200)) tolak(429, 'Jatah pesan hari ini sudah habis. Coba lagi besok.')
      await kirimPesan(b.chat, isi)
      return {}
    } catch (e) { if (e instanceof Tolak || e.code) throw e; return tolak(502, e.message) }
  },
}
const RUTE_ME = (name, email, data, rev) => ({ akun: true, user: { name, email }, data, rev })

export async function handle(req, res) {
  const kirim = (status, body) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(body))
  }
  try {
    const nama = new URL(req.url, 'http://x').pathname.replace(/^\/api\//, '')
    const f = RUTE[`${req.method} ${nama}`] ?? tolak(404, 'Alamat API tidak ada.')
    // Permintaan yang mengubah data hanya diterima dari halaman LARAS sendiri.
    if (req.method !== 'GET') {
      let asal
      try { asal = new URL(req.headers.origin).host } catch { /* tanpa Origin */ }
      if (asal !== (req.headers['x-forwarded-host'] ?? req.headers.host)) tolak(403, 'Permintaan ditolak.')
    }
    if (!['me', 'ai', 'telegram'].includes(nama) && !process.env.DATABASE_URL) tolak(503, 'Fitur akun belum diaktifkan di server ini.')
    const hasil = await f(req, res)
    if (!res.writableEnded) kirim(200, hasil)
  } catch (e) {
    if (e instanceof Tolak) return kirim(e.status, { error: e.message })
    console.error('API', req.method, req.url?.split('?')[0], e.code ?? '', e.message)
    kirim(500, { error: 'Server sedang bermasalah. Coba lagi sebentar.' })
  }
}
