/**
 * Aturan bisnis LARAS. Semua fungsi murni: menerima data, mengembalikan data baru.
 *
 * Stok, saldo kas, utang, dan piutang tidak disimpan sebagai angka. Semuanya dihitung
 * dari catatan (moves dan payments), jadi angkanya tidak bisa berbeda dari riwayatnya.
 */
import { addDays, daysBetween, num, rp } from './format.js'

export const KATEGORI_KAS = [
  // laba: 'biaya' mengurangi laba, 'hpp' sudah terhitung di modal produk, 'bukan' tidak memengaruhi laba
  { nama: 'Upah produksi', arah: 'keluar', laba: 'hpp', sifat: 'variabel' },
  { nama: 'Listrik dan gas produksi', arah: 'keluar', laba: 'hpp', sifat: 'variabel' },
  { nama: 'Sewa tempat', arah: 'keluar', laba: 'biaya', sifat: 'tetap' },
  { nama: 'Gaji tetap', arah: 'keluar', laba: 'biaya', sifat: 'tetap' },
  { nama: 'Internet dan pulsa', arah: 'keluar', laba: 'biaya', sifat: 'tetap' },
  { nama: 'Iklan dan promosi', arah: 'keluar', laba: 'biaya', sifat: 'tetap' },
  { nama: 'Ongkos kirim', arah: 'keluar', laba: 'biaya', sifat: 'variabel' },
  { nama: 'Biaya lain', arah: 'keluar', laba: 'biaya', sifat: 'tetap' },
  { nama: 'Beli alat', arah: 'keluar', laba: 'bukan' },
  { nama: 'Ambil pribadi', arah: 'keluar', laba: 'bukan' },
  { nama: 'Cicilan pinjaman', arah: 'keluar', laba: 'bukan' },
  { nama: 'Modal pemilik', arah: 'masuk', laba: 'bukan' },
  { nama: 'Pinjaman', arah: 'masuk', laba: 'bukan' },
  { nama: 'Pendapatan lain', arah: 'masuk', laba: 'pendapatan' },
]
export const METODE = ['Tunai', 'Transfer', 'QRIS']
export const JENIS_PELANGGAN = ['Perorangan', 'Langganan', 'Reseller', 'Instansi']
export const MARGIN_TIPIS = 0.3
const PPH_FINAL = 0.005
const BATAS_BEBAS_PPH = 500_000_000

export const emptyDb = () => ({
  v: 1,
  demo: false,
  usaha: { name: '', location: '', category: '', bentuk: 'perorangan' },
  seq: {},
  products: [], materials: [], suppliers: [], customers: [],
  sales: [], purchases: [], productions: [], payments: [], moves: [],
  scenarios: [], legal: {}, reserveMonths: 3,
})

const sum = (list, f) => list.reduce((s, x) => s + f(x), 0)
const round4 = (n) => Math.round(n * 1e4) / 1e4
const byId = (list, id) => list.find((x) => x.id === id)
const fail = (msg) => { throw new Error(msg) }
const cekTelepon = (s) => { const t = (s ?? '').trim(); return !t || /^\+?[\d\s()-]{8,20}$/.test(t) ? t : fail('Nomor telepon hanya berisi angka, minimal 8 digit.') }
const checkMoney = (n, label) => (Number.isFinite(n) && n >= 0 ? n : fail(`${label} harus berupa angka nol atau lebih.`))
const checkQty = (n, label) => (Number.isFinite(n) && n > 0 ? n : fail(`${label} harus lebih dari nol.`))
const checkDate = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? '') ? s : fail('Isi tanggal terlebih dahulu.'))

function nextId(db, prefix) {
  const n = (db.seq[prefix] ?? 0) + 1
  return [`${prefix}-${String(n).padStart(4, '0')}`, { ...db.seq, [prefix]: n }]
}

/* ---------- Angka turunan ---------- */

export function stockMap(db) {
  const m = new Map()
  for (const v of db.moves) m.set(v.refId, round4((m.get(v.refId) ?? 0) + v.qty))
  return m
}

/** prices: harga pengganti per id bahan, untuk menghitung "bagaimana jika". */
export function unitCost(db, product, prices = {}) {
  if (product.costMode !== 'resep') return prices[product.id] ?? product.cost
  const bahan = sum(product.recipe, (r) => (prices[r.materialId] ?? byId(db.materials, r.materialId)?.price ?? 0) * r.qty)
  return Math.round(bahan + product.labor + product.overhead)
}

/* ---------- Kedaluwarsa. Setiap pergerakan membawa tanggal kedaluwarsa kelompoknya (exp), jadi sisa per kelompok cukup dijumlahkan. ---------- */

export function batches(db, refId) {
  const m = new Map()
  for (const v of db.moves) if (v.refId === refId) m.set(v.exp ?? '', round4((m.get(v.exp ?? '') ?? 0) + v.qty))
  return [...m].filter(([, qty]) => qty > 0).map(([exp, qty]) => ({ exp: exp || null, qty }))
    .sort((a, b) => (a.exp ?? '9999').localeCompare(b.exp ?? '9999'))
}
const layak = (b, tgl) => !b.exp || b.exp >= tgl

/** Stok yang masih boleh dijual atau dipakai pada tanggal itu. */
export function usableMap(db, tgl) {
  const m = new Map()
  for (const v of db.moves) if (!v.exp || v.exp >= tgl) m.set(v.refId, round4((m.get(v.refId) ?? 0) + v.qty))
  return m
}

/** Ambil barang dari yang paling cepat kedaluwarsa. Pemanggil sudah memastikan jumlahnya cukup. */
function take(list, qty) {
  const out = []
  for (const b of list) {
    if (qty <= 0) break
    const n = Math.min(b.qty, qty)
    out.push({ exp: b.exp, qty: -n })
    qty = round4(qty - n)
  }
  return out
}
const expFor = (item, tgl) => (item.shelf > 0 ? addDays(tgl, item.shelf) : null)

/** Kelompok barang yang sudah lewat atau mendekati kedaluwarsa. Barang yang masa simpannya pendek diingatkan lebih dekat harinya. */
export function expiring(db, todayYmd) {
  const cek = (list, kind) => list.flatMap((item) => batches(db, item.id).flatMap(({ exp, qty }) => {
    if (!exp) return []
    const hari = daysBetween(todayYmd, exp)
    const batas = item.shelf > 0 ? Math.min(7, Math.ceil(item.shelf * 0.3)) : 7
    return [{ item, kind, exp, qty, hari, status: hari < 0 ? 'lewat' : hari <= batas ? 'segera' : 'aman' }]
  }))
  return [...cek(db.products, 'product'), ...cek(db.materials, 'material')].sort((a, b) => a.hari - b.hari)
}

export const margin = (price, cost) => (price > 0 ? (price - cost) / price : 0)

/** Harga jual terendah yang mencapai target margin, dibulatkan naik ke kelipatan Rp500. */
export const priceForMargin = (cost, target) => Math.ceil(cost / (1 - target) / 500) * 500

export function stockStatus(stock, min) {
  if (stock <= 0) return 'habis'
  return stock <= min ? 'menipis' : 'aman'
}

/** Produk yang modalnya berubah bila harga berubah menjadi `prices`. */
export function priceImpact(db, prices) {
  return db.products.flatMap((p) => {
    const before = unitCost(db, p)
    const after = unitCost(db, p, prices)
    if (before === after) return []
    const m = margin(p.price, before)
    return [{
      product: p, before, after,
      marginBefore: m,
      marginAfter: margin(p.price, after),
      suggested: after > before && m > 0 && m < 1 ? priceForMargin(after, m) : p.price,
    }]
  }).sort((a, b) => a.marginAfter - b.marginAfter)
}

export const cashBalance = (db) => sum(db.payments, (p) => (p.arah === 'masuk' ? p.jumlah : -p.jumlah))

/** Tagihan yang belum lunas. kind 'piutang' dari penjualan, 'utang' dari pembelian. */
export function openBills(db, todayYmd) {
  const paid = new Map()
  for (const p of db.payments) if (p.ref) paid.set(p.ref, (paid.get(p.ref) ?? 0) + p.jumlah)
  const bills = (docs, kind) => docs.filter((d) => !d.batal).map((d) => {
    const dibayar = paid.get(d.id) ?? 0
    const sisa = d.total - dibayar
    const hari = d.due ? daysBetween(todayYmd, d.due) : null
    const status = hari === null ? 'berjalan' : hari < 0 ? 'terlambat' : hari <= 3 ? 'segera' : 'berjalan'
    return { doc: d, kind, dibayar, sisa, hari, status }
  }).filter((b) => b.sisa > 0)
  return [...bills(db.sales, 'piutang'), ...bills(db.purchases, 'utang')]
    .sort((a, b) => (a.hari ?? 9999) - (b.hari ?? 9999))
}

/** Di mana uang usaha berada saat ini. */
export function moneyMap(db, todayYmd) {
  const stock = stockMap(db)
  const bills = openBills(db, todayYmd)
  const nilai = (list, cost) => sum(list, (x) => Math.max(0, stock.get(x.id) ?? 0) * cost(x))
  return {
    kas: cashBalance(db),
    piutang: sum(bills.filter((b) => b.kind === 'piutang'), (b) => b.sisa),
    produk: Math.round(nilai(db.products, (p) => unitCost(db, p))),
    bahan: Math.round(nilai(db.materials, (m) => m.price)),
    utang: sum(bills.filter((b) => b.kind === 'utang'), (b) => b.sisa),
  }
}

const inRange = (d, from, to) => d >= from && d <= to
const kategori = (nama) => KATEGORI_KAS.find((k) => k.nama === nama)
const saleCost = (s) => sum(s.items, (i) => i.qty * i.cost)

/** Laba rugi periode. Pembelian bahan tidak langsung jadi beban, ia menjadi modal saat produk terjual. */
export function report(db, from, to) {
  const sales = db.sales.filter((s) => !s.batal && inRange(s.tgl, from, to))
  const kas = db.payments.filter((p) => p.jenis === 'kas' && !p.batal && inRange(p.tgl, from, to))
  const omzet = sum(sales, (s) => s.total)
  const hpp = Math.round(sum(sales, saleCost))
  const lain = sum(kas.filter((p) => kategori(p.kategori)?.laba === 'pendapatan'), (p) => p.jumlah)
  const biaya = {}
  for (const p of kas) if (kategori(p.kategori)?.laba === 'biaya') biaya[p.kategori] = (biaya[p.kategori] ?? 0) + p.jumlah
  const totalBiaya = sum(Object.values(biaya), (x) => x)
  const selisihStok = Math.round(sum(db.moves.filter((m) => m.type === 'opname' && inRange(m.tgl, from, to)), (m) => m.qty * m.cost))
  const buang = Math.round(sum(db.moves.filter((m) => m.type === 'buang' && inRange(m.tgl, from, to)), (m) => m.qty * m.cost))
  const laba = omzet - hpp + lain - totalBiaya + selisihStok + buang

  const omzetTahun = (sampai) =>
    sum(db.sales.filter((s) => !s.batal && inRange(s.tgl, `${to.slice(0, 4)}-01-01`, sampai)), (s) => s.total)
  const kena = (x) => Math.max(0, x - BATAS_BEBAS_PPH)
  const awal = from > `${to.slice(0, 4)}-01-01` ? omzetTahun(addDays(from, -1)) : 0
  const dasarPph = db.usaha.bentuk === 'perorangan' ? kena(omzetTahun(to)) - kena(awal) : omzet

  return {
    omzet, hpp, labaKotor: omzet - hpp, lain, biaya, totalBiaya, selisihStok, buang, laba,
    jumlahNota: sales.length, dasarPph, pph: Math.round(dasarPph * PPH_FINAL),
  }
}

export function topProducts(db, from, to) {
  const m = new Map()
  for (const s of db.sales) {
    if (s.batal || !inRange(s.tgl, from, to)) continue
    // Potongan nota dibagi rata menurut nilai barang agar jumlahnya sama dengan omzet.
    const ratio = s.subtotal > 0 ? s.total / s.subtotal : 0
    for (const i of s.items) {
      const r = m.get(i.productId) ?? { id: i.productId, name: i.name, qty: 0, omzet: 0, laba: 0 }
      r.qty += i.qty
      r.omzet += i.qty * i.price * ratio
      r.laba += i.qty * (i.price * ratio - i.cost)
      m.set(i.productId, r)
    }
  }
  return [...m.values()].sort((a, b) => b.omzet - a.omzet)
}

export function cashflow(db, from, to) {
  const rows = db.payments.filter((p) => inRange(p.tgl, from, to))
  const label = (p) => p.jenis === 'jual' ? 'Penjualan' : p.jenis === 'beli' ? 'Belanja bahan dan barang' : p.jenis === 'batal' ? 'Pembatalan nota' : p.kategori
  const group = (arah) => {
    const g = {}
    for (const p of rows) if (p.arah === arah) g[label(p)] = (g[label(p)] ?? 0) + p.jumlah
    return Object.entries(g).sort((a, b) => b[1] - a[1])
  }
  const masuk = sum(rows.filter((p) => p.arah === 'masuk'), (p) => p.jumlah)
  const keluar = sum(rows.filter((p) => p.arah === 'keluar'), (p) => p.jumlah)
  return { rows, masuk, keluar, bersih: masuk - keluar, perMasuk: group('masuk'), perKeluar: group('keluar') }
}

/** Titik impas dan daya tahan, memakai 30 hari terakhir. */
export function breakEven(db, todayYmd) {
  const from = addDays(todayYmd, -29)
  const r = report(db, from, todayYmd)
  const biaya = (sifat) => sum(Object.entries(r.biaya).filter(([k]) => kategori(k).sifat === sifat), ([, v]) => v)
  const tetap = biaya('tetap')
  const kontribusi = r.omzet > 0 ? (r.omzet - r.hpp - biaya('variabel')) / r.omzet : 0
  const kas = cashBalance(db)
  return {
    omzet: r.omzet, tetap, kontribusi,
    impas: kontribusi > 0 ? Math.ceil(tetap / kontribusi) : null,
    kas, targetCadangan: tetap * db.reserveMonths,
    hariBertahan: tetap > 0 ? Math.max(0, Math.floor(kas / (tetap / 30))) : null,
  }
}

/** Periode mingguan yang berakhir hari ini, dari yang paling lama. */
export function weekly(db, todayYmd, count = 8) {
  return Array.from({ length: count }, (_, i) => {
    const to = addDays(todayYmd, -7 * (count - 1 - i))
    const from = addDays(to, -6)
    const r = report(db, from, to)
    const c = cashflow(db, from, to)
    return { from, to, omzet: r.omzet, laba: r.laba, masuk: c.masuk, keluar: c.keluar }
  })
}

/* ---------- Pemeriksaan sebelum disimpan ---------- */

export function saleTotals(items, discount = 0) {
  const subtotal = sum(items, (i) => i.qty * i.price)
  return { subtotal, total: Math.round(subtotal - discount) }
}

/** Kejanggalan yang tidak dilarang tetapi sering berarti salah ketik. */
const kunciNama = (s) => (s ?? '').trim().toLowerCase()
/** Nota menyimpan nama pembeli, dan nama pelanggan tidak boleh kembar, jadi nama cukup sebagai penghubung. */
export const cariPelanggan = (db, nama) => (kunciNama(nama) ? db.customers.find((c) => kunciNama(c.name) === kunciNama(nama)) : undefined)
const sisaPiutang = (db, nama, tgl) => sum(openBills(db, tgl).filter((b) => b.kind === 'piutang' && kunciNama(b.doc.customer) === kunciNama(nama)), (b) => b.sisa)

/** Semua yang tercatat tentang satu pelanggan, dari nota sampai uangnya. */
export function profilPelanggan(db, c, todayYmd) {
  const punya = (x) => kunciNama(x) === kunciNama(c.name)
  const nota = db.sales.filter((s) => punya(s.customer)).sort((a, b) => b.tgl.localeCompare(a.tgl) || b.id.localeCompare(a.id))
  const sah = nota.filter((s) => !s.batal)
  const id = new Set(nota.map((s) => s.id))
  const beli = new Map()
  for (const i of sah.flatMap((s) => s.items)) beli.set(i.name, (beli.get(i.name) ?? 0) + i.qty)
  const tagihan = openBills(db, todayYmd).filter((b) => id.has(b.doc.id))
  return {
    nota, tagihan, jumlah: sah.length, total: sum(sah, (s) => s.total), terakhir: sah[0]?.tgl ?? null,
    sisa: sum(tagihan, (b) => b.sisa), telat: tagihan.filter((b) => b.status === 'terlambat').length,
    sering: [...beli].sort((a, b) => b[1] - a[1]),
    uang: db.payments.filter((p) => punya(p.pihak) || id.has(p.ref) || nota.some((s) => p.id === `${s.id}/batal`)).sort((a, b) => b.tgl.localeCompare(a.tgl)),
    belanja: db.purchases.filter((p) => punya(p.untuk)),
  }
}

/** Ganti nama di semua catatan supaya riwayatnya tidak terputus. */
export function gantiNamaPelanggan(db, lama, baru) {
  const g = (o, k) => (kunciNama(o[k]) === kunciNama(lama) ? { ...o, [k]: baru } : o)
  const nota = new Set(db.sales.filter((s) => kunciNama(s.customer) === kunciNama(lama)).map((s) => s.id))
  return { ...db, sales: db.sales.map((s) => g(s, 'customer')), purchases: db.purchases.map((p) => g(p, 'untuk')), payments: db.payments.map((p) => (nota.has(p.ref) ? { ...p, ket: baru } : g(p, 'pihak'))) }
}

/** Alamat chat WhatsApp, atau null bila nomornya belum diisi. */
export function waLink(phone, text = '') {
  const n = (phone ?? '').replace(/\D/g, '').replace(/^0/, '62')
  return n.length >= 9 ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null
}

export function saleWarnings(db, draft) {
  const out = []
  const stock = usableMap(db, draft.tgl)
  for (const i of draft.items) {
    const p = byId(db.products, i.productId)
    if (!p) continue
    const cost = unitCost(db, p)
    if (i.price < cost) out.push(`${p.name} dijual ${rp(i.price)}, di bawah modal ${rp(cost)}.`)
    else if (Math.abs(i.price - p.price) > p.price * 0.25) out.push(`Harga ${p.name} berbeda jauh dari katalog (${rp(p.price)}).`)
    const sisa = (stock.get(p.id) ?? 0) - i.qty
    if (sisa >= 0 && sisa <= p.min) out.push(`Sisa stok ${p.name} tinggal ${num(sisa)} setelah nota ini.`)
  }
  const { total } = saleTotals(draft.items, draft.discount)
  const c = cariPelanggan(db, draft.customer)
  if (c?.batas > 0 && draft.paid < total) {
    const nanti = sisaPiutang(db, c.name, draft.tgl) + total - draft.paid
    if (nanti > c.batas) out.push(`Piutang ${c.name} akan menjadi ${rp(nanti)}, melewati batasnya ${rp(c.batas)}.`)
  }
  const twin = total > 0 && db.sales.find((s) => !s.batal && s.tgl === draft.tgl && s.total === total &&
    (s.customer || '').toLowerCase() === (draft.customer || '').trim().toLowerCase())
  if (twin) out.push(`Mirip dengan nota ${twin.id}: tanggal, pembeli, dan totalnya sama. Pastikan tidak tercatat dua kali.`)
  return out
}

function checkPayment(total, paid, due) {
  checkMoney(paid, 'Jumlah dibayar')
  if (paid > total) fail('Jumlah dibayar melebihi total nota.')
  if (paid < total) checkDate(due || fail('Nota belum lunas. Isi tanggal jatuh tempo.'))
}

/* ---------- Perintah: satu catatan mengubah stok, kas, dan tagihan sekaligus ---------- */

export function addSale(db, d) {
  checkDate(d.tgl)
  if (!d.items.length) fail('Pilih minimal satu produk.')
  const stock = usableMap(db, d.tgl)
  const need = new Map()
  const items = d.items.map((i) => {
    const p = byId(db.products, i.productId) ?? fail('Ada barang yang belum dipasangkan dengan produk di katalog.')
    checkQty(i.qty, `Jumlah ${p.name}`)
    checkMoney(i.price, `Harga ${p.name}`)
    need.set(p.id, (need.get(p.id) ?? 0) + i.qty)
    if (need.get(p.id) > (stock.get(p.id) ?? 0)) {
      const lewat = round4((stockMap(db).get(p.id) ?? 0) - (stock.get(p.id) ?? 0))
      fail(`Stok ${p.name} hanya ${num(stock.get(p.id) ?? 0)}${lewat > 0 ? ` yang layak jual, ${num(lewat)} lagi sudah kedaluwarsa` : ''}. Kurangi jumlah atau tambah stok dulu.`)
    }
    return { productId: p.id, name: p.name, qty: i.qty, price: i.price, cost: unitCost(db, p) }
  })
  const discount = checkMoney(d.discount ?? 0, 'Potongan')
  const { subtotal, total } = saleTotals(items, discount)
  if (total < 0) fail('Potongan melebihi nilai barang.')
  checkPayment(total, d.paid, d.due)
  const customer = (d.customer ?? '').trim()
  if (d.paid < total && !customer) fail('Nota belum lunas perlu nama pembeli.')

  const moves = []
  for (const [pid, qty] of need) {
    const cost = items.find((i) => i.productId === pid).cost
    for (const b of take(batches(db, pid).filter((x) => layak(x, d.tgl)), qty)) moves.push({ tgl: d.tgl, kind: 'product', refId: pid, ...b, type: 'jual', cost })
  }
  const [id, seq] = nextId(db, 'PJ')
  let customers = db.customers
  if (d.simpanPelanggan !== false && customer && !cariPelanggan(db, customer)) {
    customers = [...customers, { id: `plg-${id}`, name: customer, phone: cekTelepon(d.telepon), note: '' }]
  }
  return {
    ...db, seq, customers,
    sales: [...db.sales, { id, tgl: d.tgl, customer, items, subtotal, discount, total, due: d.paid < total ? d.due : null, source: d.source ?? 'Kasir' }],
    moves: [...db.moves, ...moves.map((m) => ({ ...m, doc: id }))],
    payments: d.paid > 0
      ? [...db.payments, { id: `${id}/1`, tgl: d.tgl, arah: 'masuk', jumlah: d.paid, jenis: 'jual', ref: id, metode: d.metode, ket: customer || 'Pembeli umum' }]
      : db.payments,
  }
}

/** Harga baru per id dari sebuah belanja; dipakai untuk pratinjau dampak sebelum disimpan. */
export function purchasePrices(db, items) {
  const prices = {}
  for (const i of items) {
    const ref = byId(i.kind === 'material' ? db.materials : db.products, i.refId)
    if (ref && i.price > 0 && i.price !== (i.kind === 'material' ? ref.price : ref.cost)) prices[i.refId] = i.price
  }
  return prices
}

export function setMaterialPrice(db, id, price, tgl) {
  checkQty(price, 'Harga bahan')
  return {
    ...db,
    materials: db.materials.map((m) => m.id !== id || m.price === price ? m : { ...m, price, history: [...m.history, { price, tgl }] }),
  }
}

export function addPurchase(db, d) {
  checkDate(d.tgl)
  const supplier = byId(db.suppliers, d.supplierId) ?? fail('Pilih supplier.')
  if (!d.items.length) fail('Pilih minimal satu bahan atau barang.')
  const items = d.items.map((i) => {
    const ref = byId(i.kind === 'material' ? db.materials : db.products, i.refId) ?? fail('Ada baris yang belum memilih bahan atau barang.')
    checkQty(i.qty, `Jumlah ${ref.name}`)
    checkQty(i.price, `Harga ${ref.name}`)
    return { kind: i.kind, refId: i.refId, name: ref.name, unit: ref.unit ?? 'pcs', qty: i.qty, price: i.price, exp: i.exp ? checkDate(i.exp) : expFor(ref, d.tgl) }
  })
  const total = Math.round(sum(items, (i) => i.qty * i.price))
  checkPayment(total, d.paid, d.due)
  const [id, seq] = nextId(db, 'PB')
  let next = {
    ...db, seq,
    purchases: [...db.purchases, { id, tgl: d.tgl, supplierId: supplier.id, supplier: supplier.name, ...(d.untuk && { untuk: d.untuk }), items, total, due: d.paid < total ? d.due : null }],
    moves: [...db.moves, ...items.map((i) => ({ tgl: d.tgl, kind: i.kind, refId: i.refId, qty: i.qty, exp: i.exp, type: 'beli', doc: id, cost: i.price }))],
    payments: d.paid > 0
      ? [...db.payments, { id: `${id}/1`, tgl: d.tgl, arah: 'keluar', jumlah: d.paid, jenis: 'beli', ref: id, metode: d.metode, ket: supplier.name }]
      : db.payments,
  }
  for (const i of items) {
    if (i.kind === 'material') next = setMaterialPrice(next, i.refId, i.price, d.tgl)
    else next = { ...next, products: next.products.map((p) => (p.id === i.refId ? { ...p, cost: i.price } : p)) }
  }
  return next
}

export function productionNeeds(db, product, qty, tgl) {
  const stock = usableMap(db, tgl)
  return product.recipe.map((r) => {
    const m = byId(db.materials, r.materialId)
    const need = round4(r.qty * qty)
    const have = stock.get(r.materialId) ?? 0
    return { material: m, need, have, short: Math.max(0, round4(need - have)) }
  })
}

export function addProduction(db, { tgl, productId, qty }) {
  checkDate(tgl)
  const p = byId(db.products, productId) ?? fail('Pilih produk yang diproduksi.')
  if (p.costMode !== 'resep') fail(`${p.name} tidak punya resep. Catat stoknya lewat Pembelian.`)
  checkQty(qty, 'Jumlah produksi')
  const needs = productionNeeds(db, p, qty, tgl)
  const short = needs.filter((n) => n.short > 0)
  if (short.length) fail(`Bahan kurang: ${short.map((n) => `${n.material.name} kurang ${num(n.short)} ${n.material.unit}`).join(', ')}.`)
  const [id, seq] = nextId(db, 'PR')
  return {
    ...db, seq,
    productions: [...db.productions, { id, tgl, productId, name: p.name, qty }],
    moves: [
      ...db.moves,
      ...needs.flatMap((n) => take(batches(db, n.material.id).filter((b) => layak(b, tgl)), n.need).map((b) => ({ tgl, kind: 'material', refId: n.material.id, ...b, type: 'produksi', doc: id, cost: n.material.price }))),
      { tgl, kind: 'product', refId: p.id, qty, exp: expFor(p, tgl), type: 'produksi', doc: id, cost: unitCost(db, p) },
    ],
  }
}

/** Hitung fisik: yang dicatat selisihnya, bukan menimpa angka stok. */
export function countStock(db, { tgl, kind, refId, actual, note }) {
  checkDate(tgl)
  checkMoney(actual, 'Jumlah hasil hitung')
  const ref = byId(kind === 'material' ? db.materials : db.products, refId) ?? fail('Barang tidak ditemukan.')
  const diff = round4(actual - (stockMap(db).get(refId) ?? 0))
  if (diff === 0) fail('Jumlahnya sudah sama dengan catatan, tidak ada yang perlu diubah.')
  const [id, seq] = nextId(db, 'OP')
  const cost = kind === 'material' ? ref.price : unitCost(db, ref)
  // Barang yang kurang dianggap dari kelompok paling lama, barang yang lebih masuk ke kelompok paling baru.
  const list = batches(db, refId)
  const parts = diff < 0 ? take(list, -diff) : [{ exp: list.length ? list.at(-1).exp : expFor(ref, tgl), qty: diff }]
  return { ...db, seq, moves: [...db.moves, ...parts.map((b) => ({ tgl, kind, refId, ...b, type: 'opname', doc: id, cost, note }))] }
}

/** Keluarkan semua kelompok yang sudah kedaluwarsa. Nilainya tercatat sebagai kerugian. */
export function discardExpired(db, { tgl, kind, refId }) {
  checkDate(tgl)
  const ref = byId(kind === 'material' ? db.materials : db.products, refId) ?? fail('Barang tidak ditemukan.')
  const old = batches(db, refId).filter((b) => !layak(b, tgl))
  if (!old.length) fail('Tidak ada yang kedaluwarsa pada barang ini.')
  const [id, seq] = nextId(db, 'BG')
  const cost = kind === 'material' ? ref.price : unitCost(db, ref)
  return { ...db, seq, moves: [...db.moves, ...old.map((b) => ({ tgl, kind, refId, qty: -b.qty, exp: b.exp, type: 'buang', doc: id, cost }))] }
}

export function addCash(db, d) {
  checkDate(d.tgl)
  const k = kategori(d.kategori) ?? fail('Pilih kategori.')
  checkQty(d.jumlah, 'Jumlah uang')
  const [id, seq] = nextId(db, 'KS')
  return { ...db, seq, payments: [...db.payments, { id, tgl: d.tgl, arah: k.arah, jumlah: d.jumlah, jenis: 'kas', kategori: k.nama, metode: d.metode, ket: (d.ket ?? '').trim() || k.nama, ...((d.pihak ?? '').trim() && { pihak: d.pihak.trim() }) }] }
}

export function payBill(db, { docId, tgl, jumlah, metode }) {
  checkDate(tgl)
  const bill = openBills(db, tgl).find((b) => b.doc.id === docId) ?? fail('Tagihan ini sudah lunas.')
  checkQty(jumlah, 'Jumlah bayar')
  if (jumlah > bill.sisa) fail(`Sisa tagihan hanya ${rp(bill.sisa)}.`)
  const jual = bill.kind === 'piutang'
  const n = db.payments.filter((p) => p.ref === docId).length + 1
  return {
    ...db,
    payments: [...db.payments, { id: `${docId}/${n}`, tgl, arah: jual ? 'masuk' : 'keluar', jumlah, jenis: jual ? 'jual' : 'beli', ref: docId, metode, ket: bill.doc.customer ?? bill.doc.supplier }],
  }
}

/** Nota tidak dihapus. Pembatalan menulis catatan balik supaya jejaknya tetap ada. */
export function voidDoc(db, id, tgl) {
  const list = id.startsWith('PJ') ? 'sales' : 'purchases'
  const doc = byId(db[list], id) ?? fail('Nota tidak ditemukan.')
  if (doc.batal) fail('Nota ini sudah dibatalkan.')
  const back = db.moves.filter((m) => m.doc === id).map((m) => ({ ...m, tgl, qty: -m.qty, type: 'batal' }))
  for (const m of back) if (m.qty < 0 && (batches(db, m.refId).find((b) => b.exp === (m.exp ?? null))?.qty ?? 0) < -m.qty) fail('Barang dari nota ini sudah terpakai, jadi pembelian tidak bisa dibatalkan.')
  const paid = db.payments.filter((p) => p.ref === id)
  const total = sum(paid, (p) => p.jumlah)
  return {
    ...db,
    [list]: db[list].map((x) => (x.id === id ? { ...x, batal: tgl } : x)),
    moves: [...db.moves, ...back],
    payments: total > 0
      ? [...db.payments, { id: `${id}/batal`, tgl, arah: list === 'sales' ? 'keluar' : 'masuk', jumlah: total, jenis: 'batal', metode: paid[0].metode, ket: `Pembatalan ${id}` }]
      : db.payments,
  }
}

/** Simpan data induk (products, materials, suppliers, customers). Stok awal dicatat sebagai pergerakan. */
export function saveItem(db, list, item, opening = 0) {
  const name = (item.name ?? '').trim() || fail('Nama wajib diisi.')
  const same = (f) => db[list].some((x) => x.id !== item.id && (x[f] ?? '').toLowerCase() === item[f].trim().toLowerCase())
  if (list === 'products') {
    checkQty(item.price, 'Harga jual')
    checkMoney(item.min, 'Batas stok')
    if (item.sku.trim() && same('sku')) fail(`Kode ${item.sku} sudah dipakai produk lain.`)
    if (item.costMode === 'resep') {
      if (!item.recipe.length) fail('Resep belum berisi bahan.')
      for (const r of item.recipe) {
        if (!byId(db.materials, r.materialId)) fail('Ada baris resep yang belum memilih bahan.')
        checkQty(r.qty, 'Jumlah bahan di resep')
      }
    } else checkMoney(item.cost, 'Modal per produk')
  }
  if (list === 'materials') {
    checkQty(item.price, 'Harga bahan')
    if (!byId(db.suppliers, item.supplierId)) fail('Pilih supplier.')
  }
  if (list === 'customers') {
    if (same('name')) fail(`Pelanggan bernama ${name} sudah ada.`)
    cekTelepon(item.phone)
    checkMoney(item.tempo ?? 0, 'Tempo bayar')
    checkMoney(item.batas ?? 0, 'Batas piutang')
  }
  if (list === 'products' || list === 'materials') checkMoney(item.shelf ?? 0, 'Masa simpan')
  checkMoney(opening, 'Stok awal')

  const clean = { ...item, name }
  if (item.id) return { ...db, [list]: db[list].map((x) => (x.id === item.id ? clean : x)) }
  const [id, seq] = nextId(db, { products: 'BRG', materials: 'BHN', suppliers: 'SUP', customers: 'PLG' }[list])
  const next = { ...db, seq, [list]: [...db[list], { ...clean, id }] }
  if (opening <= 0) return next
  const kind = list === 'materials' ? 'material' : 'product'
  const cost = kind === 'material' ? item.price : unitCost(next, { ...clean, id })
  return { ...next, moves: [...next.moves, { tgl: item.tgl, kind, refId: id, qty: opening, exp: expFor(item, item.tgl), type: 'awal', doc: id, cost }] }
}

/** Alasan suatu data belum boleh dihapus, atau null bila aman. */
export function usedBy(db, list, id) {
  if (list === 'products' && db.moves.some((m) => m.refId === id)) return 'Produk ini punya riwayat stok, jadi tidak bisa dihapus.'
  if (list === 'materials') {
    if (db.products.some((p) => p.costMode === 'resep' && p.recipe.some((r) => r.materialId === id))) return 'Bahan ini dipakai di resep produk.'
    if (db.moves.some((m) => m.refId === id)) return 'Bahan ini punya riwayat stok, jadi tidak bisa dihapus.'
  }
  if (list === 'suppliers' && (db.materials.some((m) => m.supplierId === id) || db.purchases.some((p) => p.supplierId === id))) return 'Supplier ini masih punya bahan atau riwayat belanja.'
  return null
}
export function removeItem(db, list, id) {
  const why = usedBy(db, list, id)
  if (why) fail(why)
  return { ...db, [list]: db[list].filter((x) => x.id !== id) }
}

/** Periksa berkas cadangan sebelum menimpa data yang ada. */
export function parseBackup(text) {
  let d
  try { d = JSON.parse(text) } catch { fail('Berkas ini bukan cadangan LARAS yang utuh.') }
  const base = emptyDb()
  const ok = d && d.v === 1 && Object.entries(base).every(([k, v]) =>
    Array.isArray(v) ? Array.isArray(d[k]) : typeof v === typeof d[k] && d[k] !== null)
  if (!ok) fail('Isi berkas tidak cocok dengan format cadangan LARAS.')
  if (![...d.moves.map((m) => m.qty), ...d.payments.map((p) => p.jumlah)].every(Number.isFinite)) fail('Ada angka yang rusak di berkas cadangan ini.')
  return d
}
