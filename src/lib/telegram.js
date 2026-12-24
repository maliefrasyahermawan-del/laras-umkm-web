import { bawaan } from './bawaan.js'

/**
 * Menagih lewat bot Telegram. Bot milik pengguna dipanggil langsung dari browser, jadi tokennya tidak melewati server LARAS.
 * Bot bawaan ({ server: true }) dipanggil lewat server, jadi tokennya tidak pernah sampai ke browser.
 * Bot hanya bisa mengirim ke orang yang sudah menekan Start, jadi tiap pelanggan dihubungkan dulu lewat tautan berkode acak.
 */
const KEY = 'laras_telegram'
/** { token, username, nama, chat } dengan chat = Telegram pemilik, dipakai untuk pesan uji dan demo. */
export function botKu() {
  let b = null
  try { b = JSON.parse(localStorage.getItem(KEY)) } catch { /* dianggap belum ada */ }
  if (b && !b.server) return b
  return bawaan.bot ? { ...(b?.username === bawaan.bot && b), server: true, username: bawaan.bot } : null
}
export const simpanBot = (b) => (b ? localStorage.setItem(KEY, JSON.stringify(b)) : localStorage.removeItem(KEY))

export const kodeBaru = () => crypto.randomUUID().replaceAll('-', '')
export const tautanBot = (bot, kode) => `https://t.me/${bot.username}?start=${kode}`

const GALAT = {
  401: 'Token bot ditolak Telegram. Salin lagi dari BotFather.',
  403: 'Bot diblokir atau belum di-Start oleh penerima.',
  404: 'Token bot ditolak Telegram. Salin lagi dari BotFather.',
  409: 'Bot ini sedang dipakai program lain, jadi LARAS tidak bisa membaca pesannya.',
  429: 'Terlalu banyak pesan. Tunggu sebentar lalu coba lagi.',
}
async function panggil(token, metode, isi = {}) {
  let j
  try {
    j = await (await fetch(`https://api.telegram.org/bot${token}/${metode}`, { method: 'POST', body: new URLSearchParams(isi), signal: AbortSignal.timeout(20_000) })).json()
  } catch { throw new Error('Tidak bisa menghubungi Telegram. Periksa koneksi internetmu.') }
  if (!j.ok) throw new Error(GALAT[j.error_code] ?? `Telegram menolak permintaan ini. ${String(j.description ?? '').slice(0, 200)}`)
  return j.result
}

async function lewatServer(isi) {
  let r
  try { r = await fetch('api/telegram', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isi) }) } catch { throw new Error('Tidak bisa menghubungi server LARAS. Periksa koneksi internetmu.') }
  const j = await r.json().catch(() => null)
  if (!r.ok || !j) throw new Error(j?.error ?? 'Server tidak menjawab dengan benar. Coba lagi sebentar.')
  return j
}

export async function cekBot(token) {
  token = token.trim()
  if (!/^\d{5,}:[\w-]{30,}$/.test(token)) throw new Error('Token bot belum benar. Bentuknya angka, titik dua, lalu huruf acak.')
  const r = await panggil(token, 'getMe')
  return { token, username: r.username, nama: r.first_name }
}
/** Chat pribadi yang menekan Start dengan kode ini, atau null. Telegram menyimpan pesan masuk selama 24 jam. */
const namaChat = (c) => [c.first_name, c.last_name].filter(Boolean).join(' ')
const kabar = (bot) => panggil(bot.token, 'getUpdates', { offset: -100 })
export async function cariChat(bot, kode) {
  if (bot.server) return (await lewatServer({ aksi: 'cari', kode })).chat
  const u = await kabar(bot)
  const m = u.findLast((x) => x.message?.chat.type === 'private' && x.message.text === `/start ${kode}`)?.message
  return m ? { id: m.chat.id, nama: namaChat(m.chat), lihat: m.message_id } : null
}
/** Pesan pribadi yang masuk ke bot dalam 24 jam terakhir. Bot bawaan hanya memberi pesan dari `chats` yang sudah terhubung. */
export const pesanMasuk = async (bot, chats = []) => bot.server ? (await lewatServer({ aksi: 'pesan', chats: chats.map(({ id, izin }) => ({ id, izin })) })).pesan : (await kabar(bot)).filter((x) => x.message?.chat.type === 'private').map(({ message: m }) => ({ id: m.message_id, chat: m.chat.id, nama: namaChat(m.chat), at: m.date * 1000, teks: (m.text ?? m.caption ?? '').slice(0, 2000) }))
export const kirimTelegram = (bot, chat, text) => bot.server ? lewatServer({ aksi: 'kirim', chat: { id: chat.id, izin: chat.izin }, teks: text }) : panggil(bot.token, 'sendMessage', { chat_id: chat.id, text })
