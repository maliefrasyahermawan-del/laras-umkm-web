/**
 * Menagih lewat bot Telegram milik pengguna. Browser memanggil Telegram langsung, jadi token tidak melewati server LARAS.
 * Bot hanya bisa mengirim ke orang yang sudah menekan Start, jadi tiap pelanggan dihubungkan dulu lewat tautan berkode acak.
 */
const KEY = 'laras_telegram'
/** { token, username, nama, chat } dengan chat = Telegram pemilik, dipakai untuk pesan uji dan demo. */
export function botKu() { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }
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
  const u = await kabar(bot)
  const m = u.findLast((x) => x.message?.chat.type === 'private' && x.message.text === `/start ${kode}`)?.message
  return m ? { id: m.chat.id, nama: namaChat(m.chat), lihat: m.message_id } : null
}
/** Pesan pribadi yang masuk ke bot dalam 24 jam terakhir. */
export const pesanMasuk = async (bot) => (await kabar(bot)).filter((x) => x.message?.chat.type === 'private').map(({ message: m }) => ({ id: m.message_id, chat: m.chat.id, nama: namaChat(m.chat), at: m.date * 1000, teks: (m.text ?? m.caption ?? '').slice(0, 2000) }))
export const kirimTelegram = (bot, chat, text) => panggil(bot.token, 'sendMessage', { chat_id: chat.id, text })
