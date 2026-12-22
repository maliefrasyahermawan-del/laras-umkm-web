/** Angka untuk dashboard. Semuanya turunan dari catatan yang sama dengan laporan. */
import { addDays, parseYmd } from './format.js'
import { cashBalance, usableMap } from './laras.js'

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const dalam = (d, from, to) => d >= from && d <= to
const sah = (list, from, to) => list.filter((x) => !x.batal && dalam(x.tgl, from, to))

/** Jumlahkan per kelompok menjadi [[nama, nilai]] dari yang terbesar. */
export function kelompok(list, nama, nilai) {
  const g = new Map()
  for (const x of list) g.set(nama(x), (g.get(nama(x)) ?? 0) + nilai(x))
  return [...g].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
}
/** Gabungkan ekor yang kecil supaya diagram tetap terbaca. */
export const ringkas = (list, n = 5) => (list.length <= n ? list : [...list.slice(0, n - 1), ['Lainnya', list.slice(n - 1).reduce((s, [, v]) => s + v, 0)]])

export function perHari(db, from, to) {
  const t = Array(7).fill(0)
  for (const s of sah(db.sales, from, to)) t[(parseYmd(s.tgl).getDay() + 6) % 7] += s.total
  return HARI.map((h, i) => [h, t[i]])
}
export const penjualan = (db, from, to) => sah(db.sales, from, to)
export const pembelian = (db, from, to) => sah(db.purchases, from, to)

/** Saldo kas di akhir tiap hari. */
export function saldoHarian(db, from, to) {
  const ubah = new Map()
  let saldo = cashBalance(db)
  for (const p of db.payments) {
    const v = p.arah === 'masuk' ? p.jumlah : -p.jumlah
    if (p.tgl >= from) saldo -= v
    ubah.set(p.tgl, (ubah.get(p.tgl) ?? 0) + v)
  }
  const out = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push([d, (saldo += ubah.get(d) ?? 0)])
  return out
}

/** Perkiraan berapa hari lagi stok habis, dari rata-rata penjualan 30 hari terakhir. */
export function tahanStok(db, today) {
  const stok = usableMap(db, today)
  const laku = new Map(kelompok(sah(db.sales, addDays(today, -29), today).flatMap((s) => s.items), (i) => i.productId, (i) => i.qty))
  return db.products.filter((p) => laku.get(p.id)).map((p) => [p.name, Math.max(0, Math.floor((stok.get(p.id) ?? 0) / (laku.get(p.id) / 30)))]).sort((a, b) => a[1] - b[1])
}
