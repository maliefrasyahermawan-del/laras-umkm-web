import test from 'node:test'
import assert from 'node:assert/strict'
import * as L from '../src/lib/laras.js'
import { demoDb } from '../src/lib/demo.js'
import { parseChat } from '../src/lib/chat.js'
import { cocokkan, parseBalasan, parseBukti, parseNota } from '../src/lib/scan.js'
import { perHari, ringkas, saldoHarian } from '../src/lib/dash.js'
import { chatAi } from '../src/lib/scan.js'
import { TUJUAN, answer, perintahChat, ringkasUsaha } from '../src/lib/jawab.js'
import { MODEL, pilihModel } from '../src/lib/ai-providers.js'
import { ADEGAN, lamaBaca } from '../src/lib/adegan.js'
import { bacaAgen, balasLokal, catatChat, contohPesan, perintahAgen, setujuiPesanan } from '../src/lib/agen.js'
import { cariChat, cekBot, kirimTelegram } from '../src/lib/telegram.js'
import { addDays, parseQty } from '../src/lib/format.js'

const T = '2026-12-22'
const db = demoDb(T, 'batik')
const dapur = demoDb(T, 'dapur')
const stok = (d, id) => L.stockMap(d).get(id)
const jual = (d, o = {}) => L.addSale(d, { tgl: T, items: [{ productId: 'KMJ-001', qty: 2, price: 245000 }], discount: 0, paid: 490000, metode: 'Tunai', customer: '', ...o })

test('modal resep sama dengan aplikasi mobile', () => {
  const cost = (id) => L.unitCost(db, db.products.find((p) => p.id === id))
  assert.equal(cost('BCP-001'), 150000)
  assert.equal(cost('KMJ-001'), 130000)
  assert.equal(cost('BTL-001'), 514000)
})

test('satu nota mengubah stok, kas, dan laba sekaligus', () => {
  const n = jual(db)
  assert.equal(stok(n, 'KMJ-001'), stok(db, 'KMJ-001') - 2)
  assert.equal(L.cashBalance(n), L.cashBalance(db) + 490000)
  assert.equal(L.report(n, T, T).laba - L.report(db, T, T).laba, 490000 - 2 * 130000)
})

test('nota belum lunas menjadi piutang dan bisa dilunasi', () => {
  assert.throws(() => jual(db, { paid: 100000 }), /jatuh tempo/)
  assert.throws(() => jual(db, { paid: 100000, due: T }), /nama pembeli/)
  let n = jual(db, { paid: 100000, due: T, customer: 'Bu Ani' })
  const id = n.sales.at(-1).id
  const sisa = () => L.openBills(n, T).find((b) => b.doc.id === id)?.sisa
  assert.equal(sisa(), 390000)
  assert.throws(() => L.payBill(n, { docId: id, tgl: T, jumlah: 400000, metode: 'Tunai' }), /Sisa tagihan/)
  n = L.payBill(n, { docId: id, tgl: T, jumlah: 390000, metode: 'Tunai' })
  assert.equal(sisa(), undefined)
})

test('stok tidak bisa minus, termasuk bila produk sama ditulis dua kali', () => {
  const s = stok(db, 'KMJ-001')
  const i = (qty) => ({ productId: 'KMJ-001', qty, price: 1000 })
  assert.throws(() => jual(db, { items: [i(s), i(1)], paid: 0, due: T, customer: 'A' }), /hanya/)
})

test('pembatalan mengembalikan stok dan kas tanpa menghapus nota', () => {
  const n = jual(db)
  const id = n.sales.at(-1).id
  const v = L.voidDoc(n, id, T)
  assert.equal(stok(v, 'KMJ-001'), stok(db, 'KMJ-001'))
  assert.equal(L.cashBalance(v), L.cashBalance(db))
  assert.equal(L.report(v, T, T).omzet, L.report(db, T, T).omzet)
  assert.ok(v.sales.find((s) => s.id === id).batal)
  assert.throws(() => L.voidDoc(v, id, T), /sudah dibatalkan/)
})

test('harga bahan naik saat belanja mengubah modal semua produk yang memakainya', () => {
  const items = [{ kind: 'material', refId: 'mat-mori', qty: 10, price: 30000 }]
  const impact = L.priceImpact(db, L.purchasePrices(db, items))
  assert.equal(impact.find((i) => i.product.id === 'BCP-001').after, 154600)
  const n = L.addPurchase(db, { tgl: T, supplierId: 'sup-klewer', items, paid: 300000, metode: 'Tunai' })
  assert.equal(L.unitCost(n, n.products.find((p) => p.id === 'BCP-001')), 154600)
  assert.equal(n.materials.find((m) => m.id === 'mat-mori').history.at(-1).price, 30000)
  // Belanja bahan bukan beban: laba tidak berubah sampai produknya terjual.
  assert.equal(L.report(n, T, T).laba, L.report(db, T, T).laba)
})

test('saran harga menjaga margin lama', () => {
  for (const i of L.priceImpact(db, { 'mat-mori': 35000 })) assert.ok(L.margin(i.suggested, i.after) >= i.marginBefore - 1e-9)
})

test('produksi memindahkan bahan menjadi produk, dan ditolak bila bahan kurang', () => {
  const n = L.addProduction(db, { tgl: T, productId: 'KMJ-001', qty: 2 })
  assert.equal(stok(n, 'KMJ-001'), stok(db, 'KMJ-001') + 2)
  assert.ok(Math.abs(stok(db, 'mat-mori') - stok(n, 'mat-mori') - 4.4) < 1e-6)
  assert.throws(() => L.addProduction(db, { tgl: T, productId: 'KMJ-001', qty: 500 }), /Bahan kurang/)
})

test('stok tiga usaha contoh tidak pernah minus, juga per kelompok kedaluwarsa', () => {
  for (const d of [db, dapur, demoDb(T, 'toko')]) {
    const run = new Map()
    for (const m of d.moves) {
      const k = `${m.refId} ${m.exp}`
      run.set(k, (run.get(k) ?? 0) + m.qty)
      assert.ok(run.get(k) > -1e-6, `${k} ${m.doc}`)
    }
    assert.ok(L.cashBalance(d) > 0)
  }
})

test('kedaluwarsa: yang paling dekat keluar dulu, yang lewat tidak bisa dijual, dan dibuang jadi kerugian', () => {
  let d = { ...L.emptyDb(), suppliers: [{ id: 's', name: 'S' }], products: [{ id: 'p', name: 'Kopi', sku: '', price: 1000, min: 0, shelf: 5, cost: 500, costMode: 'manual', recipe: [] }] }
  const beli = (x, tgl, qty, exp) => L.addPurchase(x, { tgl, supplierId: 's', items: [{ kind: 'product', refId: 'p', qty, price: 500, exp }], paid: qty * 500, metode: 'Tunai' })
  const jualKopi = (x, tgl, qty) => L.addSale(x, { tgl, items: [{ productId: 'p', qty, price: 1000 }], paid: qty * 1000, metode: 'Tunai' })
  d = beli(d, '2026-12-10', 4)
  d = beli(d, '2026-12-12', 6, '2026-12-20')
  assert.deepEqual(L.batches(d, 'p'), [{ exp: '2026-12-15', qty: 4 }, { exp: '2026-12-20', qty: 6 }])
  d = jualKopi(d, '2026-12-15', 5)
  assert.deepEqual(L.batches(d, 'p'), [{ exp: '2026-12-20', qty: 5 }])
  const id = d.sales[0].id
  assert.deepEqual(L.batches(L.voidDoc(d, id, '2026-12-16'), 'p'), [{ exp: '2026-12-15', qty: 4 }, { exp: '2026-12-20', qty: 6 }])
  assert.throws(() => jualKopi(d, '2026-12-21', 1), /5 lagi sudah kedaluwarsa/)
  assert.equal(L.expiring(d, '2026-12-19')[0].status, 'segera')
  assert.throws(() => L.discardExpired(d, { tgl: '2026-12-20', kind: 'product', refId: 'p' }), /Tidak ada/)
  const b = L.discardExpired(d, { tgl: '2026-12-21', kind: 'product', refId: 'p' })
  assert.equal(L.stockMap(b).get('p'), 0)
  assert.equal(L.report(b, '2026-12-21', '2026-12-21').laba, -2500)
})

test('nota dari foto: jumlah, harga, tanggal, dan nama yang salah baca sedikit', () => {
  const n = parseNota('DAPUR TARI\nTanggal 20/12/2026\nNama: Bu Rina\n3 x Dimsum Ayarn isi 10   105.000\nNugget Ayam 500 gram 2 42.000 84.000\nRisol Mayo isi 5\n1 x 28.000 28.000\nTOTAL 217.000\nDP 50.000', T)
  assert.equal(n.tgl, '2026-12-20')
  assert.equal(n.nama, 'Bu Rina')
  assert.equal(n.total, 217000)
  assert.equal(n.dibayar, 50000)
  assert.deepEqual(n.items.map((i) => [cocokkan(i.nama, dapur.products).item?.id, i.jumlah, i.harga]), [['DMS-001', 3, 35000], ['NGT-001', 2, 42000], ['RSL-001', 1, 28000]])
  assert.equal(cocokkan('Sepatu lari', dapur.products).item, null)
  assert.equal(cocokkan('Daging ayam giling', dapur.materials).item, null) // dua supplier, pengguna yang memilih
})

test('balasan AI diperiksa sebelum dipakai', () => {
  const r = parseBalasan('Ini hasilnya:\n```json\n{"nama":"A","tanggal":"2099-01-01","barang":[{"nama":"Kopi","jumlah":"2","harga":-5},{"x":1}],"total":"abc"}\n```', T)
  assert.deepEqual(r, { nama: 'A', tgl: null, total: null, dibayar: null, items: [{ nama: 'Kopi', jumlah: 2, harga: 0, pas: true }] })
  assert.throws(() => parseBalasan('maaf', T), /tidak bisa dibaca/)
})

test('PPh hanya dari omzet di atas Rp500 juta setahun untuk perorangan', () => {
  const big = (o) => ({ ...db, usaha: { ...db.usaha, bentuk: o }, sales: [
    { id: 'a', tgl: '2026-03-01', total: 450e6, subtotal: 450e6, items: [] }, { id: 'b', tgl: '2026-12-05', total: 100e6, subtotal: 100e6, items: [] }] })
  assert.equal(L.report(big('perorangan'), '2026-12-01', '2026-12-31').pph, 250000)
  assert.equal(L.report(big('badan'), '2026-12-01', '2026-12-31').pph, 500000)
})

test('peringatan harga di bawah modal dan nota kembar', () => {
  const d = { tgl: T, customer: '', discount: 0, items: [{ productId: 'KMJ-001', qty: 2, price: 100000 }] }
  assert.match(L.saleWarnings(db, d).join(), /di bawah modal/)
  const n = jual(db)
  assert.match(L.saleWarnings(n, { ...d, items: [{ productId: 'KMJ-001', qty: 2, price: 245000 }] }).join(), /dua kali/)
})

test('cadangan rusak ditolak, cadangan utuh diterima', () => {
  assert.throws(() => L.parseBackup('{'), /utuh/)
  assert.throws(() => L.parseBackup('{"v":1}'), /format/)
  assert.deepEqual(L.parseBackup(JSON.stringify(db)), JSON.parse(JSON.stringify(db)))
})

test('chat: katalog, DP, nama, dan tanggal', () => {
  const r = parseChat('Halo kak mau pesan 2 kemeja batik pria sama 1 dress batik wanita ya, atas nama Bu Rina. DP 300rb dulu, sisanya tgl 28 desember', db.products, T)
  assert.deepEqual(r.items.map((i) => [i.productId, i.qty]), [['KMJ-001', 2], ['DRS-001', 1]])
  assert.equal(r.customer, 'Bu Rina')
  assert.equal(r.paid, 300000)
  assert.equal(r.status, 'sebagian')
  assert.equal(r.due, '2026-12-28')
})

test('chat: nama tidak lengkap ditebak dan ditandai perlu dicek', () => {
  const r = parseChat('[21/12/26 10.23] Dinda: pesan 3 batik kawung, transfer sudah kak', db.products, T)
  assert.equal(r.items[0].productId, 'BCP-001')
  assert.equal(r.items[0].sure, false)
  assert.equal(r.status, 'lunas')
  assert.equal(parseChat('2 mangkok bakso', db.products, T).items[0].productId, '')
  assert.equal(parseChat('besok ambil', db.products, T).due, addDays(T, 1))
})

test('jumlah yang diketik dibaca dengan cara Indonesia', () => {
  assert.deepEqual(['1.000', '2,5', '0.5', '0.125', '12.500', '1.250.000', ''].map(parseQty), [1000, 2.5, .5, .125, 12500, 1250000, 0])
})

test('angka dashboard sama dengan laporan', () => {
  const from = '2026-12-01'
  assert.equal(perHari(dapur, from, T).reduce((s, [, v]) => s + v, 0), L.report(dapur, from, T).omzet)
  const saldo = saldoHarian(dapur, from, T)
  assert.equal(saldo.at(-1)[1], L.cashBalance(dapur))
  assert.equal(saldo.at(-1)[1] - saldo[0][1], L.cashflow(dapur, '2026-12-02', T).bersih)
  assert.deepEqual(ringkas([['a', 5], ['b', 4], ['c', 3], ['d', 2]], 3), [['a', 5], ['b', 4], ['Lainnya', 5]])
})

test('nama model dicocokkan walau penyedia menulisnya berbeda', () => {
  assert.equal(pilihModel('deepseek-v4.1-flash', ['deepseek-v4.1-flash-ultra', 'DeepSeek/DeepSeek-V4.1-Flash-1214', 'glm']), 'DeepSeek/DeepSeek-V4.1-Flash-1214')
  assert.equal(pilihModel('deepseek-v4.1-flash', ['x/deepseek-v4.1-flash', 'deepseek-v4.1-flash-fast']), 'x/deepseek-v4.1-flash')
  assert.equal(pilihModel('deepseek-v4.1-flash', ['glm', 'deepseek-v4.1-flash-fast']), null)
  // Setiap pilihan di dropdown dikenali di daftar Command Code (dibaca 23 Desember 2026).
  const cc = ['gpt-6-luna', 'deepseek/deepseek-v4.1-flash', 'deepseek/deepseek-v4.1-flash-fast', 'z-ai/glm-5.3-flash', 'z-ai/glm-5.3-flashx', 'minimax/minimax-m3.1-flash', 'xiaomi/mimo-v2.6-flash', 'meta/muse-ember', 'meta/muse-ember-1.1']
  assert.equal(new Set(MODEL.map(([m]) => pilihModel(m, cc))).size, MODEL.length)
  assert.ok(MODEL.every(([m]) => pilihModel(m, cc)))
})

test('baris total yang salah baca satu huruf tidak menjadi barang', () => {
  const n = parseNota('1 x Dimsum Ayam isi 10 35.000\nTOLAL 35.000', '2026-12-23')
  assert.equal(n.items.length, 1)
  assert.equal(n.total, 35000)
})

test('pelanggan tersambung ke nota, tempo, kas, belanja, dan ganti nama', () => {
  let d = demoDb('2026-12-23')
  const c = d.customers.find((x) => x.name === 'Warung Mbak Yuni')
  const p = L.profilPelanggan(d, c, '2026-12-23')
  assert.equal(p.sisa, 200000)
  assert.equal(p.telat, 1)
  const nota = (o) => ({ tgl: '2026-12-23', items: [{ productId: 'SSS-001', qty: 4, price: 36000 }], discount: 0, paid: 0, due: '2026-12-30', metode: 'Tunai', ...o })
  assert.ok(L.saleWarnings(d, nota({ customer: 'warung mbak yuni' })).some((w) => w.includes('melewati batasnya')))
  // Nama saja tidak menambah daftar pelanggan, pelanggan baru menambah beserta nomornya.
  assert.equal(L.addSale(d, nota({ customer: 'Orang Lewat', simpanPelanggan: false })).customers.length, d.customers.length)
  assert.equal(L.addSale(d, nota({ customer: 'Bu Baru', telepon: '081234567890' })).customers.at(-1).phone, '081234567890')
  assert.throws(() => L.addSale(d, nota({ customer: 'Bu Baru', telepon: 'abc' })), /Nomor telepon/)
  d = L.addCash(d, { tgl: '2026-12-23', kategori: 'Ongkos kirim', jumlah: 5000, metode: 'Tunai', pihak: c.name })
  d = L.gantiNamaPelanggan(L.saveItem(d, 'customers', { ...c, name: 'Warung Yuni' }), c.name, 'Warung Yuni')
  const n = L.profilPelanggan(d, d.customers.find((x) => x.id === c.id), '2026-12-23')
  assert.equal(n.jumlah, p.jumlah)
  assert.equal(n.uang.length, p.uang.length + 1)
  assert.equal(L.waLink('0812-3456-7890', 'a b'), 'https://wa.me/6281234567890?text=a%20b')
  assert.equal(L.waLink(''), null)
})

test('ringkasan untuk AI memakai angka laporan dan tidak membawa kontak pelanggan', () => {
  for (const jenis of ['dapur', 'batik', 'toko']) {
    const d = demoDb('2026-12-23', jenis)
    d.customers[0] = { ...d.customers[0], phone: '081299998888', alamat: 'Jalan Rahasia 7' }
    const s = ringkasUsaha(d, '2026-12-23')
    assert.equal(s.bulan_ini.laba_bersih, L.report(d, '2026-12-01', '2026-12-23').laba)
    assert.ok(Object.values(s.bulan_ini).every(Number.isFinite))
    assert.ok(s.produk.every((p) => Number.isFinite(p.margin_persen)))
    assert.doesNotMatch(perintahChat(d, '2026-12-23'), /081299998888|Jalan Rahasia|NaN/)
  }
  assert.ok(Object.hasOwn(TUJUAN, 'tagihan'))
})

test('jawaban AI yang datang terpotong-potong disambung dengan benar', async (t) => {
  const asli = globalThis.fetch
  t.after(() => { globalThis.fetch = asli })
  const potong = (...p) => { globalThis.fetch = async () => new Response(new ReadableStream({ start(c) { for (const x of p) c.enqueue(new TextEncoder().encode(x)); c.close() } }), { headers: { 'content-type': 'text/event-stream' } }) }
  const d = (s) => `data: ${JSON.stringify({ choices: [{ delta: { content: s } }] })}\n\n`
  const penuh = d('Laba ') + d('naik')
  potong(penuh.slice(0, 30), penuh.slice(30), 'data: [DONE]\n\n')
  const muncul = []
  assert.equal(await chatAi({}, [], { onText: (x) => muncul.push(x) }), 'Laba naik')
  assert.deepEqual(muncul, ['Laba ', 'Laba naik'])
  potong(d('Lab'), 'data: {"error":{"message":"putus"}}\n\n')
  await assert.rejects(chatAi({}, [], { onText() {} }), /terputus/)
  potong('data: [DONE]\n\n')
  await assert.rejects(chatAi({}, [], { onText() {} }), /tidak memberi jawaban/)
})

test('mode statis menjawab semua contoh pertanyaan, termasuk saat catatan masih kosong', () => {
  const tanya = ['apa yang perlu dikerjakan minggu ini?', 'laba bulan ini berapa?', 'siapa yang perlu ditagih?', 'produk paling laku?', 'barang kedaluwarsa', 'titik impas', 'pelanggan terbaik', 'stok menipis', 'saldo kas', 'pajak']
  for (const d of [...['dapur', 'batik', 'toko'].map((j) => demoDb('2026-12-23', j)), L.emptyDb({ name: 'Baru' })])
    for (const q of tanya) {
      const a = answer(d, '2026-12-23', q)
      assert.ok(Object.hasOwn(TUJUAN, a[0].slice(2)), q)
      assert.doesNotMatch(a[1], /NaN|undefined|null|Infinity/, q)
    }
  assert.match(answer(demoDb('2026-12-23'), '2026-12-23', 'siapa yang perlu ditagih?')[1], /^Tagih Warung Mbak Yuni/)
})

test('naskah demo muat dalam 3 menit dan tiap adegan bisa diputar', () => {
  const total = ADEGAN.reduce((s, a) => s + lamaBaca(a), 0)
  // Sisanya untuk adegan yang gerakannya lebih lama daripada bacaannya, terutama saat menunggu AI dan pembaca foto.
  assert.ok(total <= 145, `${total} detik`)
  assert.ok(dapur.materials.some((m) => m.id === 'mat-ayam' && m.price === 50000))
})

test('bukti transfer: jumlah tanpa biaya admin dan tanggal Indonesia', () => {
  const t = 'gopay\nRp50.000\nTanggal 24 Des 2026\nJumlah Rp50.000\nBiaya admin Rp2.000 Gratis!\nTotal Rp50.000'
  assert.deepEqual(parseBukti(t, '2026-12-24'), { jumlah: 50000, tgl: '2026-12-24' })
  assert.equal(parseBukti(t, '2026-12-23').tgl, null)
  assert.deepEqual(parseBukti('Biaya admin Rp2.500\nTotal Rp152.500\nNominal Rp150.000\n03/12/2026', '2026-12-24'), { jumlah: 150000, tgl: '2026-12-03' })
  assert.equal(parseBukti('halo', '2026-12-24').jumlah, null)
})

test('bot Telegram: hanya chat pribadi dengan kode yang cocok yang terhubung', async (t) => {
  const asli = globalThis.fetch
  t.after(() => { globalThis.fetch = asli })
  const pesan = (id, text, type = 'private') => ({ message: { message_id: id * 10, text, chat: { id, type, first_name: 'Yuni' } } })
  let minta
  globalThis.fetch = async (url, o) => { minta = { url, isi: Object.fromEntries(o.body) }; return Response.json(url.endsWith('getUpdates') ? { ok: true, result: [pesan(1, '/start'), pesan(2, '/start abc', 'group'), pesan(3, '/start abc'), pesan(4, '/start abcd')] } : { ok: false, error_code: 403 }) }
  const bot = { token: '12345:tiruan' }
  assert.deepEqual(await cariChat(bot, 'abc'), { id: 3, nama: 'Yuni', lihat: 30 })
  assert.equal(await cariChat(bot, 'lain'), null)
  await assert.rejects(kirimTelegram(bot, { id: 3 }, 'Halo & salam'), /belum di-Start/)
  assert.deepEqual(minta.isi, { chat_id: '3', text: 'Halo & salam' })
  await assert.rejects(cekBot('bukan token'), /belum benar/)
})

test('asisten pelanggan: menjawab, mengusulkan pesanan, dan tidak mengubah buku sebelum disetujui', () => {
  const c = dapur.customers.find((x) => x.name === 'Warung Mbak Yuni')
  const [tanya, pesan, tagihan] = contohPesan(dapur, T)
  assert.match(balasLokal(dapur, c, tanya, T).teks, /Masih ada/)
  const sisa = L.openBills(dapur, T).filter((b) => b.doc.customer === c.name).reduce((s, b) => s + b.sisa, 0)
  assert.ok(sisa > 50000)
  assert.ok(balasLokal(dapur, c, tagihan, T).teks.includes(sisa.toLocaleString('id-ID')))
  assert.equal(balasLokal(dapur, c, 'saya sudah transfer ya', T).pemilik, true)
  const r = balasLokal(dapur, c, pesan, T)
  assert.equal(r.pesanan[0].qty, 3)
  const d = catatChat(dapur, c.id, { dari: 'agen', ...r })
  assert.equal(d.sales.length, dapur.sales.length)
  const x = d.customers.find((y) => y.id === c.id)
  const n = setujuiPesanan(d, x, x.chat[0], T)
  assert.equal(stok(n, r.pesanan[0].productId), stok(d, r.pesanan[0].productId) - 3)
  assert.equal(n.customers.find((y) => y.id === c.id).chat[0].nota, n.sales.at(-1).id)

  // Harga dari AI diabaikan, barang asing atau jumlah berlebih kembali ke pemilik, dan data rahasia tidak ikut.
  const ai = (pesanan) => bacaAgen(dapur, T, JSON.stringify({ balasan: 'Siap', pesanan }))
  const id = r.pesanan[0].productId
  assert.equal(ai([{ id, jumlah: 1, harga: 1 }]).pesanan[0].price, dapur.products.find((p) => p.id === id).price)
  for (const salah of [[{ id: 'XXX', jumlah: 1 }], [{ id, jumlah: 99999 }], [{ id, jumlah: -1 }]]) assert.deepEqual([ai(salah).pesanan, ai(salah).pemilik], [null, true])
  assert.equal(ai([]).pemilik, false)
  assert.throws(() => bacaAgen(dapur, T, 'halo'))
  const p = perintahAgen(dapur, c, T)
  assert.ok(!p.includes('Kantin SMP Harapan') && !/modal|"cost"/.test(p.split('DATA:')[1]))
})
