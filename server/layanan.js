/** AI dan bot Telegram bawaan server. Kuncinya hanya dibaca dari variabel lingkungan dan tidak pernah dikirim ke browser. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { AI, MODEL, pilihModel } from '../src/lib/ai-providers.js'

const env = (k) => process.env[k]?.trim() || ''
export const aiBawaan = () => (env('LARAS_AI_KEY') ? { provider: env('LARAS_AI_PROVIDER') || 'opendesign', key: env('LARAS_AI_KEY') } : null)

const TANPA = ['gpt-6-luna'] // tidak ditawarkan ke pengunjung karena memakai kunci bersama
let model
/** Model yang ditawarkan ke pengunjung, dengan nama persis di penyedia. Hanya yang tersedia untuk kunci server. */
export async function modelBawaan() {
  const a = aiBawaan()
  const mau = env('LARAS_AI_MODEL') ? env('LARAS_AI_MODEL').split(',').map((m) => m.trim()).filter(Boolean) : MODEL.map(([m]) => m).filter((m) => !TANPA.includes(m))
  const p = AI[a.provider], tanda = `${a.provider} ${a.key} ${mau}`
  if (model?.tanda !== tanda) {
    model = { tanda, isi: fetch(p.daftar ?? `${p.url}/models`, { headers: { Authorization: `Bearer ${a.key}` }, signal: AbortSignal.timeout(4000) })
      .then((r) => r.json()).then((j) => { const ada = j.data.map((x) => x.id); return [...new Set(mau.map((m) => pilihModel(m, ada)).filter(Boolean))] }) }
  }
  try { const ada = await model.isi; if (ada.length) return ada } catch { model = undefined }
  return mau.slice(0, 1)
}

const MAX_TEKS = 60_000
const MAX_FOTO = 2_000_000
const isiSah = (c) => typeof c === 'string' || (Array.isArray(c) && c.every((x) => (x?.type === 'text' && typeof x.text === 'string') || (x?.type === 'image_url' && /^data:image\/(jpeg|png);base64,/.test(x.image_url?.url ?? ''))))
/** Kunci bersama membayar tiap permintaan, jadi bentuk dan ukurannya dibatasi. */
export function pesanSah(messages) {
  if (!Array.isArray(messages) || !messages.length || messages.length > 20) return false
  if (!messages.every((m) => ['system', 'user', 'assistant'].includes(m?.role) && isiSah(m.content))) return false
  const isi = messages.flatMap((m) => (typeof m.content === 'string' ? [{ text: m.content }] : m.content))
  const foto = isi.filter((x) => x.image_url)
  return foto.length <= 1 && isi.reduce((n, x) => n + (x.text?.length ?? 0), 0) <= MAX_TEKS && foto.every((x) => x.image_url.url.length <= MAX_FOTO)
}

const memori = new Map()
/** Menghitung pemakaian hari ini. Mengembalikan false bila sudah lewat batas. */
export async function dalamKuota(q, kunci, batas) {
  let n
  if (process.env.DATABASE_URL) {
    n = (await q('insert into kuota (kunci) values ($1) on conflict (kunci, hari) do update set n = kuota.n + 1 returning n', [kunci]))[0].n
    if (n === 1) await q('delete from kuota where hari < current_date - 2')
  } else {
    // shortcut: tanpa database hitungannya per proses, pasang DATABASE_URL supaya berlaku di semua server.
    const k = `${new Date().toISOString().slice(0, 10)} ${kunci}`
    if (memori.size > 10_000) memori.clear()
    memori.set(k, (n = (memori.get(k) ?? 0) + 1))
  }
  return n <= batas
}
export const pengunjung = (req) => createHash('sha256').update(String(req.headers['x-real-ip'] ?? req.headers['cf-connecting-ip'] ?? req.socket?.remoteAddress ?? '')).digest('hex').slice(0, 24)

const GALAT = { 403: 'Bot diblokir atau belum di-Start oleh penerima.', 429: 'Terlalu banyak pesan. Tunggu sebentar lalu coba lagi.' }
async function panggil(metode, isi = {}, ms = 15_000) {
  let j
  // Galat jaringan bisa memuat alamat yang berisi token, jadi tidak diteruskan.
  try { j = await (await fetch(`https://api.telegram.org/bot${env('LARAS_BOT_TOKEN')}/${metode}`, { method: 'POST', body: new URLSearchParams(isi), signal: AbortSignal.timeout(ms) })).json() } catch { throw new Error('Telegram tidak menjawab. Coba lagi sebentar.') }
  if (!j.ok) throw Object.assign(new Error(GALAT[j.error_code] ?? 'Telegram menolak permintaan ini.'), { kode: j.error_code })
  return j.result
}
let bot
/** Nama pengguna bot bawaan, atau null bila belum dipasang atau tokennya ditolak. */
export async function namaBot() {
  if (!env('LARAS_BOT_TOKEN')) return null
  if (bot?.token !== env('LARAS_BOT_TOKEN')) bot = { token: env('LARAS_BOT_TOKEN'), nama: panggil('getMe', {}, 4000).then((r) => r.username) }
  try { return await bot.nama } catch { bot = undefined; return null }
}

/** Tanda bahwa server ini yang menghubungkan chat itu. Tanpa tanda, bot tidak bisa dipakai mengirim atau membaca chat orang lain. */
const tanda = (id) => createHmac('sha256', env('LARAS_BOT_TOKEN')).update(`chat ${id}`).digest('hex')
export const berizin = (c) => Number.isSafeInteger(c?.id) && /^[a-f0-9]{64}$/.test(c.izin ?? '') && timingSafeEqual(Buffer.from(c.izin, 'hex'), Buffer.from(tanda(c.id), 'hex'))

let terakhir = { at: 0 }
/** Semua pengunjung berbagi satu bot, jadi pembacaannya digabung supaya Telegram tidak menolak. */
function kabar() {
  if (Date.now() - terakhir.at > 2000) {
    const lama = terakhir.isi
    // 409 berarti server lain sedang membaca pada saat yang sama. Hasil terakhir masih cukup baru.
    terakhir = { at: Date.now(), isi: panggil('getUpdates', { offset: -100 }).then((u) => u.map((x) => x.message).filter((m) => m?.chat.type === 'private')).catch((e) => { if (e.kode === 409) return lama ?? []; terakhir = { at: 0 }; throw e }) }
  }
  return terakhir.isi
}
export async function cari(kode) {
  const m = (await kabar()).findLast((x) => x.text === `/start ${kode}`)
  return m ? { id: m.chat.id, nama: [m.chat.first_name, m.chat.last_name].filter(Boolean).join(' '), lihat: m.message_id, izin: tanda(m.chat.id) } : null
}
export async function pesan(chats) {
  const boleh = new Set(chats.filter(berizin).map((c) => c.id))
  return (await kabar()).filter((m) => boleh.has(m.chat.id)).map((m) => ({ id: m.message_id, chat: m.chat.id, at: m.date * 1000, teks: (m.text ?? m.caption ?? '').slice(0, 2000) }))
}
export const kirimPesan = (chat, text) => panggil('sendMessage', { chat_id: chat.id, text })
