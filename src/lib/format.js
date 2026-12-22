const angka = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** Angka yang diketik: koma untuk desimal, "1.000" berarti seribu, "0.5" tetap setengah. */
export const parseQty = (s) => (s.trim() === '' ? 0 : Number(s.replace(/(?<=[1-9]\d{0,2}|\.\d{3})\.(?=\d{3}(?!\d))/g, '').replace(',', '.')))

export const num = (n) => angka.format(n)
export const rp = (n) => `${n < 0 ? '-' : ''}Rp${angka.format(Math.abs(Math.round(n)))}`
export const pct = (n) => `${angka.format(Math.round(n * 1000) / 10)}%`

/** Rp12.400.000 menjadi Rp12,4 jt, untuk label grafik. */
export function rpShort(n) {
  const a = Math.abs(n)
  const s = n < 0 ? '-' : ''
  const f = (v) => angka.format(Math.round(v * 10) / 10)
  if (a >= 1e9) return `${s}Rp${f(a / 1e9)} M`
  if (a >= 1e6) return `${s}Rp${f(a / 1e6)} jt`
  if (a >= 1e3) return `${s}Rp${f(a / 1e3)} rb`
  return rp(n)
}

// Tanggal disimpan sebagai teks 'YYYY-MM-DD' waktu setempat supaya tidak bergeser oleh zona waktu.
export const toYmd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const today = () => toYmd(new Date())
export const parseYmd = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (ymd, n) => {
  const d = parseYmd(ymd)
  d.setDate(d.getDate() + n)
  return toYmd(d)
}
export const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5)
export const tgl = (ymd) => {
  const d = parseYmd(ymd)
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`
}
export const tglShort = (ymd) => {
  const d = parseYmd(ymd)
  return `${d.getDate()} ${BULAN[d.getMonth()]}`
}
