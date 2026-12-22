/**
 * Membaca chat pesanan WhatsApp atau Instagram menjadi rancangan nota.
 * shortcut: aturan kata kunci bahasa Indonesia, ganti ke model bahasa bila format chat sangat bebas.
 * Hasilnya selalu diperiksa pengguna sebelum disimpan.
 */
import { addDays, toYmd, parseYmd } from './format.js'

const BULAN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, jun: 6, jul: 7, agu: 8, agt: 8, sep: 9, okt: 10, nov: 11, des: 12 }
const UNIT = '(?:pcs|pc|buah|biji|potong|lembar|meter|mtr|set|kodi|lusin|stel|helai|botol|liter|pack|pak|bungkus|bks|dus|kg|gram|roll|m)'
const STOP = new Set(`pesan mau order beli minta kak halo hai selamat pagi siang sore malam tolong ya dong nih yg yang atas nama
  bu pak ibu bapak mbak mas tgl tanggal dp total lunas sudah transfer kirim ambil diambil dikirim ke di jam pukul hari minggu
  bulan besok lusa dulu sisanya sisa nanti pas untuk buat dan sama dengan itu ini saja aja harga per tiap ukuran warna size
  terima kasih makasih trims thanks admin toko min jadi ada bisa apa berapa cod tf bayar isi`.split(/\s+/))

const angka = (s) => parseFloat(s.replace(',', '.'))
const title = (s) => s.trim().split(/\s+/).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
const blank = (s, a, b) => s.slice(0, a) + ' '.repeat(b - a) + s.slice(b)

function findMoney(text) {
  const re = /(rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(juta|jt|ribu|rb|k)?(?![a-z0-9])/g
  return [...text.matchAll(re)].flatMap((m) => {
    const grouped = /^\d{1,3}([.,]\d{3})+$/.test(m[2])
    let v = grouped ? Number(m[2].replace(/[.,]/g, '')) : angka(m[2])
    if (m[3]) v *= m[3] === 'juta' || m[3] === 'jt' ? 1e6 : 1e3
    const isMoney = m[1] || m[3] || grouped || v >= 10000
    // Nomor telepon bukan uang.
    if (!isMoney || (!m[1] && !m[3] && !grouped && m[2].length >= 9)) return []
    return [{ value: Math.round(v), start: m.index, end: m.index + m[0].length }]
  })
}

function findDue(work, today) {
  const y0 = Number(today.slice(0, 4))
  const year = (s) => (s ? (Number(s) < 100 ? 2000 + Number(s) : Number(s)) : y0)
  const make = (y, m, d, hasYear) => {
    let due = toYmd(new Date(y, m - 1, d))
    if (!hasYear && due < today) due = toYmd(new Date(y + 1, m - 1, d))
    return due
  }
  let m = work.match(/(?:tgl\.?|tanggal)?\s*\b(\d{1,2})\s*(jan|feb|mar|apr|mei|jun|jul|agu|agt|sep|okt|nov|des)[a-z]*(?:\s+(\d{4}|\d{2})\b)?/)
  if (m) return { due: make(year(m[3]), BULAN[m[2]], Number(m[1]), m[3]), span: [m.index, m.index + m[0].length] }
  m = work.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/)
  if (m && m[1] >= 1 && m[1] <= 31 && m[2] >= 1 && m[2] <= 12) {
    return { due: make(year(m[3]), Number(m[2]), Number(m[1]), m[3]), span: [m.index, m.index + m[0].length] }
  }
  if (/\bbesok\b/.test(work)) return { due: addDays(today, 1) }
  if (/\blusa\b/.test(work)) return { due: addDays(today, 2) }
  if (/minggu depan/.test(work)) return { due: addDays(today, 7) }
  if (/bulan depan/.test(work)) {
    const d = parseYmd(today)
    return { due: toYmd(new Date(d.getFullYear(), d.getMonth() + 1, d.getDate())) }
  }
  m = work.match(/(\d+)\s*hari\s*(?:lagi|lg)/)
  return m ? { due: addDays(today, Number(m[1])), span: [m.index, m.index + m[0].length] } : { due: null }
}

const words = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w))

/** Produk yang paling mirip, hanya bila tepat satu yang unggul dan minimal dua kata cocok. */
export function guessProduct(name, products) {
  const w = words(name)
  const ranked = products
    .map((p) => ({ p, hit: w.filter((x) => words(p.name).includes(x)).length }))
    .sort((a, b) => b.hit - a.hit)
  return ranked[0]?.hit >= 2 && ranked[0].hit > (ranked[1]?.hit ?? 0) ? ranked[0].p : null
}

export function parseChat(raw, products, today) {
  // Buang awalan ekspor WhatsApp: "[12/11/25 10.23] Nama: "
  const original = raw.split(/\r?\n/)
    .map((l) => l.replace(/^\s*\[?\d{1,2}\/\d{1,2}\/\d{2,4},?\s*\d{1,2}[.:]\d{2}(?::\d{2})?\]?\s*-?\s*[^:]{1,30}:\s*/, ''))
    .filter((l) => l.trim()).join('\n')
  let work = original.toLowerCase()
  const out = { customer: '', items: [], statedTotal: null, status: 'tidak jelas', paid: 0, due: null }

  const cust = original.match(/\b(?:atas nama|a\.?\s?n\.?|nama(?:nya| saya)?)\s*[:=]?\s+((?:(?:bu|ibu|pak|bapak|kak|mba|mbak|mas|bang)\.?\s+)?[a-z]+(?:\s+[a-z]+){0,2})/i)
  if (cust) {
    const keep = []
    const sapaan = /^(bu|ibu|pak|bapak|kak|mba|mbak|mas|bang)\.?$/i
    for (const w of cust[1].split(/\s+/)) {
      if (keep.length && STOP.has(w.toLowerCase())) break
      keep.push(w)
    }
    if (!(keep.length === 1 && sapaan.test(keep[0]))) out.customer = title(keep.join(' '))
    work = blank(work, cust.index, cust.index + cust[0].length)
  }

  const unitPrices = []
  const money = findMoney(work)
  for (const m of money) {
    const before = work.slice(Math.max(0, m.start - 22), m.start)
    const after = work.slice(m.end, m.end + 12)
    if (/(dp|uang muka|panjar|bayar dulu|transfer dulu|tf dulu|cicil\w*)\s*(sebesar|senilai|=|:)?\s*$/.test(before) || /^\s*(dulu|dp)\b/.test(after)) {
      out.paid = m.value
      out.status = 'sebagian'
    } else if (/(total|jumlah|semuanya|seluruhnya|ttl|jadi|sebesar|tagihan)\w*\s*(=|:)?\s*$/.test(before)) out.statedTotal = m.value
    else if (!/sisa\w*\s*(=|:)?\s*$/.test(before)) unitPrices.push(m.value)
  }
  for (const m of money) work = blank(work, m.start, m.end)

  const { due, span } = findDue(work, today)
  out.due = due
  if (span) work = blank(work, ...span)
  work = work.replace(/\d{8,}/g, (s) => ' '.repeat(s.length))

  if (out.status !== 'sebagian') {
    if (/belum\s+(?:di)?bayar|bayar\s+nanti|nanti\s+bayar|bayar\s+(?:pas|saat|waktu)\s+(?:ambil|diambil|terima|datang)|\bcod\b|tempo|kasbon|utang/.test(work)) out.status = 'belum'
    else if (/lunas|(?:transfer|tf)\s+(?:sudah|udah|sdh)|(?:sudah|udah|sdh|dah)\s+(?:di)?(?:transfer|tf|bayar|dibayar|lunasi)|cash|tunai/.test(work)) out.status = 'lunas'
  }

  // Nama yang persis ada di katalog. Nama terpanjang dulu agar tidak tertukar dengan nama yang lebih pendek.
  for (const p of [...products].sort((a, b) => b.name.length - a.name.length)) {
    const full = p.name.toLowerCase()
    const core = full.replace(/\s+(?:isi\s+\d+|\d+(?:[.,]\d+)?\s*(?:m|cm|mtr|meter|kg|g|gram|ml|liter|pcs))$/, '')
    const name = work.includes(full) ? full : core
    const idx = work.indexOf(name)
    if (idx < 0) continue
    const end = idx + name.length
    const head = work.slice(Math.max(0, idx - 14), idx)
    const pre = head.match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:x\\s*)?${UNIT}?\\s*$`))
    const post = work.slice(end, end + 14).match(new RegExp(`^\\s*(?:x|@)?\\s*(\\d+(?:[.,]\\d+)?)\\s*${UNIT}?(?![\\d.,a-z])`))
    const hit = pre ?? post
    out.items.push({ productId: p.id, text: p.name, qty: hit ? angka(hit[1]) : 1, price: p.price, sure: !!hit, at: idx })
    work = blank(work, pre ? idx - head.length + pre.index : idx, !pre && post ? end + post[0].length : end)
  }

  const push = (rawName, qty, at) => {
    const w = rawName.trim().split(/\s+/).filter(Boolean)
    while (w.length && STOP.has(w[0])) w.shift()
    while (w.length && STOP.has(w.at(-1))) w.pop()
    const text = w.slice(0, 5).join(' ')
    if (text.length < 3 || !(qty > 0 && qty <= 9999)) return
    const p = guessProduct(text, products)
    out.items.push({ productId: p?.id ?? '', text: title(text), qty, price: p?.price ?? 0, sure: false, at })
  }
  const generic = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:x\\s*)?${UNIT}?\\s+(?!${UNIT}\\b)([a-z][a-z0-9\\-/ ]*?)(?=\\s*(?:,|;|\\n|\\.|\\bdan\\b|\\bsama\\b|\\+|@|\\bdp\\b|\\btotal\\b|\\batas\\b|\\bya\\b|\\bkak\\b|\\buntuk\\b|\\bbuat\\b|\\bwarna\\b|\\bukuran\\b|$))`, 'g')
  for (const m of work.matchAll(generic)) push(m[2], angka(m[1]), m.index)
  if (!out.items.length) {
    for (const seg of work.split(/[,;\n.]/)) {
      const m = seg.trim().match(new RegExp(`^(.*?)(\\d+(?:[.,]\\d+)?)\\s*${UNIT}\\b`))
      if (m) push(m[1], angka(m[2]), 0)
    }
  }
  out.items.sort((a, b) => a.at - b.at)

  // Harga yang tertulis di chat menggantikan harga katalog bila jumlahnya cocok dengan barang.
  if (unitPrices.length && unitPrices.length === out.items.length) out.items.forEach((i, n) => { i.price = unitPrices[n] })
  if (out.items.length === 1 && !out.items[0].price && out.statedTotal) out.items[0].price = Math.round(out.statedTotal / out.items[0].qty)
  if (out.status === 'sebagian' && out.statedTotal && out.paid >= out.statedTotal) out.status = 'lunas'
  return out
}
