/** Kalimat ringkasan untuk laporan. Setiap kalimat berasal dari angka di tabel, tidak ada tebakan. */
import { MARGIN_TIPIS } from './laras.js'
import { num, pct, rp } from './format.js'

const beda = (a, b) => (b > 0 && a !== b ? `${a > b ? 'naik' : 'turun'} ${pct(Math.abs(a - b) / b)} dari periode sebelumnya` : null)

export function insightLaba(r, lalu) {
  if (!r.jumlahNota) return `Belum ada penjualan pada periode ini, sementara biaya usaha tercatat ${rp(r.totalBiaya)}.`
  const k = [`Omzet ${rp(r.omzet)} dari ${r.jumlahNota} nota${beda(r.omzet, lalu.omzet) ? `, ${beda(r.omzet, lalu.omzet)}` : ''}.`]
  k.push(`Dari setiap Rp100.000 penjualan, ${rp((r.hpp / r.omzet) * 1e5)} kembali menjadi modal barang dan ${rp((r.totalBiaya / r.omzet) * 1e5)} habis untuk biaya usaha.`)
  const [nama, nilai] = Object.entries(r.biaya).sort((a, b) => b[1] - a[1])[0] ?? []
  if (nama) k.push(`Biaya terbesar adalah ${nama.toLowerCase()} sebesar ${rp(nilai)}.`)
  if (r.buang < 0) k.push(`Barang kedaluwarsa yang dibuang mengurangi laba ${rp(-r.buang)}, jadi jumlah produksi atau belanjanya perlu disesuaikan.`)
  k.push(r.laba >= 0 ? `Laba bersih ${rp(r.laba)}, atau ${pct(r.laba / r.omzet)} dari omzet.` : `Usaha rugi ${rp(-r.laba)}. Laba kotor ${rp(r.labaKotor)} belum cukup menutup pengurangan di bawahnya.`)
  return k.join(' ')
}

export function insightProduk(top) {
  if (!top.length) return 'Belum ada produk yang terjual pada periode ini.'
  const total = top.reduce((s, p) => s + p.omzet, 0)
  const m = (p) => (p.omzet > 0 ? p.laba / p.omzet : 0)
  const untung = [...top].sort((a, b) => b.laba - a.laba)[0]
  const tipis = top.filter((p) => m(p) < MARGIN_TIPIS)
  return [
    `${top[0].name} menyumbang omzet terbesar, ${pct(total ? top[0].omzet / total : 0)} dari seluruh penjualan dengan ${num(top[0].qty)} terjual.`,
    `Untung kotor terbesar datang dari ${untung.name}, ${rp(untung.laba)}.`,
    tipis.length ? `Margin ${tipis.map((p) => p.name).join(', ')} di bawah ${pct(MARGIN_TIPIS)}, harga jual atau modalnya layak ditinjau.` : `Semua produk yang terjual bermargin ${pct(MARGIN_TIPIS)} atau lebih.`,
  ].join(' ')
}

export function insightKas(c) {
  if (!c.rows.length) return 'Tidak ada uang yang masuk atau keluar pada periode ini.'
  const k = [`Uang masuk ${rp(c.masuk)} dan keluar ${rp(c.keluar)}, sehingga kas ${c.bersih >= 0 ? 'bertambah' : 'berkurang'} ${rp(Math.abs(c.bersih))}.`]
  if (c.perKeluar.length) k.push(`Pengeluaran terbesar untuk ${c.perKeluar[0][0].toLowerCase()}, ${pct(c.perKeluar[0][1] / c.keluar)} dari seluruh uang keluar.`)
  return k.join(' ')
}
