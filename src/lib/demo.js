/** Membuat riwayat 10 minggu lewat perintah yang sama dengan yang dipakai pengguna, jadi stok dan kasnya konsisten. */
import { addCash, addProduction, addPurchase, addSale, countStock, discardExpired, emptyDb, expiring, payBill, productionNeeds, usableMap } from './laras.js'
import { addDays } from './format.js'
import { USAHA } from './demo-data.js'

export function demoDb(today, jenis = 'dapur') {
  const u = USAHA[jenis]
  const start = addDays(today, -70)
  let db = {
    ...emptyDb(), demo: true, jenis,
    usaha: { ...u.usaha, bentuk: 'perorangan' },
    suppliers: u.suppliers.map(([id, name, address, note]) => ({ id, name, phone: '', address, note })),
    customers: u.customers.map(([name, note, jenis = 'Perorangan', tempo = 0, batas = 0], i) => ({ id: `plg-${i + 1}`, name, phone: '', note, jenis, alamat: '', tempo, batas })),
    materials: u.materials.map(([id, supplierId, name, unit, price, , min, , shelf]) => ({ id, supplierId, name, unit, price, min, shelf, history: [{ price, tgl: start }] })),
    products: u.products.map(([id, name, category, price, labor, overhead, , min, shelf, , asal]) => {
      const resep = typeof asal === 'object'
      return { id, sku: id, name, category, price, labor, overhead, min, shelf, cost: resep ? 0 : asal, costMode: resep ? 'resep' : 'manual', recipe: resep ? Object.entries(asal).map(([m, qty]) => ({ materialId: `mat-${m}`, qty })) : [] }
    }),
  }
  const awal = (kind, id, qty, shelf, cost) => ({ tgl: start, kind, refId: id, qty, exp: shelf ? addDays(start, shelf) : null, type: 'awal', doc: id, cost })
  db.moves = [
    ...u.materials.filter((m) => m[5] > 0).map((m) => awal('material', m[0], m[5], m[8], m[4])),
    ...u.products.map((p) => awal('product', p[0], p[6], p[8], 0)),
  ]
  db = addCash(db, { tgl: start, kategori: 'Modal pemilik', jumlah: u.modal, metode: 'Transfer', ket: 'Saldo awal usaha' })

  // Acak yang selalu sama supaya data contoh tidak berubah tiap kali dimuat.
  let seed = u.seed
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const stok = (tgl, id) => usableMap(db, tgl).get(id) ?? 0
  const cash = (tgl, kategori, jumlah, ket) => { if (jumlah) db = addCash(db, { tgl, kategori, jumlah, ket, metode: 'Transfer' }) }
  let ke = 0
  const sell = (tgl, items, opt = {}) => {
    const ok = items.map(([productId, qty]) => ({ productId, qty: Math.min(qty, stok(tgl, productId)), price: db.products.find((p) => p.id === productId).price })).filter((i) => i.qty > 0)
    if (!ok.length) return
    const total = ok.reduce((s, i) => s + i.qty * i.price, 0)
    db = addSale(db, { tgl, items: ok, discount: 0, metode: pick(['Tunai', 'QRIS', 'Transfer']), customer: ke++ % 4 === 1 ? u.customers[(ke >> 2) % u.customers.length][0] : '', ...opt, paid: opt.dp ?? total, due: opt.due })
  }
  const buy = (tgl, id, { price, dp, due } = {}) => {
    const m = u.materials.find((x) => x[0] === id)
    const p = u.products.find((x) => x[0] === id)
    const qty = m ? m[7] : p[9]
    price ??= m ? db.materials.find((x) => x.id === id).price : db.products.find((x) => x.id === id).cost
    db = addPurchase(db, { tgl, supplierId: m ? m[1] : p[11], items: [{ kind: m ? 'material' : 'product', refId: id, qty, price }], metode: 'Transfer', paid: dp ?? Math.round(qty * price), due })
  }
  const restock = (tgl, p, qty = u.products.find((x) => x[0] === p.id)[9]) => {
    if (p.costMode !== 'resep') return buy(tgl, p.id)
    const kurang = () => productionNeeds(db, p, qty, tgl).filter((n) => n.short > 0)
    for (const n of kurang()) buy(tgl, n.material.id)
    if (kurang().length) return
    db = addProduction(db, { tgl, productId: p.id, qty })
    cash(tgl, 'Upah produksi', p.labor * qty, `Upah ${qty} ${p.name}`)
  }

  for (let d = 1; d <= 70; d++) {
    const tgl = addDays(start, d)
    const sisa = 70 - d
    if (sisa > 3) {
      const lewat = new Map(expiring(db, tgl).filter((e) => e.status === 'lewat').map((e) => [e.item.id, e.kind]))
      for (const [refId, kind] of lewat) db = discardExpired(db, { tgl, kind, refId })
    }
    // Hari-hari terakhir sengaja belum menambah stok agar ada yang perlu ditindak.
    if (sisa > 2) for (const p of db.products) if (stok(tgl, p.id) <= p.min) restock(tgl, p)
    if (sisa > 5) for (const m of db.materials) if (m.min > 0 && stok(tgl, m.id) <= m.min) buy(tgl, m.id)
    // Produksi berlebih menjelang akhir supaya ada contoh barang yang lewat dan hampir kedaluwarsa.
    for (const [h, id, qty] of u.berlebih ?? []) if (h === sisa) restock(tgl, db.products.find((p) => p.id === id), qty)
    const r = u.rutin
    if (d % 30 === 3) { cash(tgl, 'Sewa tempat', r.sewa, 'Sewa bulanan'); cash(tgl, 'Gaji tetap', r.gaji, 'Gaji bantuan admin') }
    if (d % 30 === 12) { cash(tgl, 'Internet dan pulsa', r.internet, 'Internet bulanan'); cash(tgl, 'Listrik dan gas produksi', r.listrik, 'Listrik dan gas') }
    if (d % 14 === 5) cash(tgl, 'Iklan dan promosi', r.iklan, 'Iklan media sosial')
    if (d % 10 === 6) cash(tgl, 'Ongkos kirim', r.ongkir, 'Kirim pesanan')
    for (let n = 0; n < u.jualPerHari; n++) if (rand() < 0.75) sell(tgl, [[pick(u.laris), 1 + Math.floor(rand() * u.maksBeli)], ...(rand() < 0.35 ? [[pick(u.laris), 1]] : [])].filter(([id], i, a) => i === 0 || id !== a[0][0]))
    for (const [h, id, price] of u.naik) if (h === sisa) buy(tgl, id, { price })
    for (const [h, items, customer, dp, jatuh] of u.tempo) if (h === sisa) sell(tgl, items, { customer, dp, due: addDays(today, jatuh) })
    for (const [h, id, dp, jatuh] of u.utang) if (h === sisa) buy(tgl, id, { dp, due: addDays(today, jatuh) })
  }
  const [rusak, note] = u.opname
  const ada = stok(today, rusak)
  if (ada > 1) db = countStock(db, { tgl: addDays(today, -2), kind: 'product', refId: rusak, actual: ada - 1, note })
  const [cust, jumlah] = u.cicil
  return payBill(db, { docId: db.sales.find((s) => s.customer === cust && s.due).id, tgl: addDays(today, -8), jumlah, metode: 'Transfer' })
}
