import { useState } from 'react'
import { Camera, TelegramLogo } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Dialog, Empty, Field, FormDialog, FormError, Money, Page, Panel, Table, Tag } from '../ui.jsx'
import { METODE, cariPelanggan, openBills, payBill, waLink } from '../lib/laras.js'
import { rp, tgl, today as hariIni } from '../lib/format.js'
import { Hubungkan } from '../Telegram.jsx'
import { catatChat } from '../lib/agen.js'
import { botKu, kirimTelegram, kodeBaru } from '../lib/telegram.js'
import { Scan } from '../Scan.jsx'
import { gambarBukti, siapkanFoto } from '../lib/scan.js'

const contohBukti = async () => { try { return await siapkanFoto(await (await fetch('contoh-bukti-transfer.jpg')).blob()) } catch { return gambarBukti(hariIni()) } }

export function Pay({ bill, onClose }) {
  const { run, today } = useStore()
  const [foto, setFoto] = useState(false)
  const [f, setF] = useState({ jumlah: bill.sisa, tgl: today, metode: 'Transfer' })
  const terima = bill.kind === 'piutang'
  return (
    <FormDialog title={`${terima ? 'Terima bayar dari' : 'Bayar ke'} ${bill.doc.customer ?? bill.doc.supplier}`} submit={terima ? 'Terima bayar' : 'Catat pembayaran'} onClose={onClose}
      onSave={() => run((d) => payBill(d, { docId: bill.doc.id, ...f }), f.jumlah === bill.sisa ? 'Tagihan lunas, kas sudah diperbarui.' : 'Pembayaran tersimpan, kas sudah diperbarui.')}>
      {terima && (foto ? <Scan bukti contoh={contohBukti} onRead={(r) => {
        const jumlah = Math.min(r.jumlah, bill.sisa)
        setF({ ...f, jumlah, tgl: r.tgl ?? f.tgl, metode: 'Transfer' })
        return r.jumlah > bill.sisa ? { bad: true, text: `Di bukti tertulis ${rp(r.jumlah)}, lebih besar dari sisa tagihan. Yang diisi ${rp(jumlah)}.` } : { text: `Terbaca ${rp(jumlah)}${r.tgl ? `, ${tgl(r.tgl)}` : ''}. Cocokkan dengan mutasi rekeningmu.` }
      }} /> : <Btn onClick={() => setFoto(true)}><Camera size={18} aria-hidden="true" />Baca foto bukti bayar</Btn>)}
      <Field label="Jumlah" hint={`Sisa tagihan ${rp(bill.sisa)}`}><Money value={f.jumlah} onChange={(jumlah) => setF({ ...f, jumlah })} /></Field>
      <div className="form two">
        <Field label="Tanggal"><input type="date" max={today} value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} /></Field>
        <Field label="Cara bayar"><select value={f.metode} onChange={(e) => setF({ ...f, metode: e.target.value })}>{METODE.map((m) => <option key={m}>{m}</option>)}</select></Field>
      </div>
    </FormDialog>
  )
}

export function Remind({ bill, onClose }) {
  const { db, run, demo } = useStore()
  const { doc, sisa, hari } = bill
  const c = cariPelanggan(db, doc.customer)
  const [bot] = useState(botKu)
  const [kirim, setKirim] = useState(null)
  // Pelanggan di demo hanya contoh, jadi tagihannya dikirim ke Telegram pemilik.
  const tujuan = demo ? bot?.chat : c?.telegram
  const [text, setText] = useState(`Halo ${doc.customer}, kami dari ${db.usaha.name}. Mengingatkan nota ${doc.id} tanggal ${tgl(doc.tgl)} masih ada sisa ${rp(sisa)}, ${hari < 0 ? `jatuh temponya ${tgl(doc.due)}` : `jatuh tempo ${tgl(doc.due)}`}. Kalau sudah dibayar, mohon kabari kami ya. Terima kasih.`)
  const [err, setErr] = useState(null)
  const wa = waLink(c?.phone, text)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); run((d) => d, 'Pesan disalin. Tempel di WhatsApp.'); onClose() }
    catch { setErr('Browser tidak mengizinkan menyalin otomatis. Pilih teksnya lalu salin manual.') }
  }
  const ubah = (patch) => run((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, ...patch } : x)) }))
  const tagih = async () => {
    setErr(null); setKirim('jalan')
    try { if (tujuan) await kirimTelegram(bot, tujuan, text); if (c) run((d) => catatChat(d, c.id, { dari: 'toko', teks: text, kirim: tujuan && 'telegram' })); setKirim('selesai') } catch (e) { setErr(e.message); setKirim(null) }
  }
  if (kirim === 'selesai') return (
    <Dialog title={tujuan ? 'Tagihan terkirim' : 'Contoh pesan'} onClose={onClose}>
      <div className="terkirim"><TelegramLogo size={28} weight="fill" aria-hidden="true" /><p>{text}</p></div>
      <p className="note" role="status">{tujuan ? `Terkirim lewat @${bot.username}${demo ? ' ke Telegram-mu, karena pelanggan di demo hanya contoh' : ` ke ${tujuan.nama}`}.` : 'Belum dikirim ke siapa pun, karena bot Telegram belum dipasang di Pengaturan.'}</p>
      <div className="dialog-foot"><Btn kind="primary" onClick={onClose}>Selesai</Btn></div>
    </Dialog>
  )
  return (
    <Dialog title="Pesan pengingat" onClose={onClose}>
      <Field label="Isi pesan"><textarea rows="6" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      {!wa && <p className="note">Isi nomor telepon di profil pelanggan supaya pesan ini bisa langsung dibuka di WhatsApp.</p>}
      {!demo && !bot && <p className="note">Mau mengirim langsung lewat Telegram? <a className="link" href="#/pengaturan/telegram">Pasang bot di Pengaturan</a>.</p>}
      {!demo && bot && !c && <p className="note">Simpan {doc.customer} sebagai pelanggan supaya bisa ditagih lewat Telegram.</p>}
      {!demo && bot && c && !tujuan && (c.kodeTelegram
        ? <Hubungkan bot={bot} kode={c.kodeTelegram} untuk={c.name} onChat={(telegram) => ubah({ telegram, kodeTelegram: undefined })} />
        : <Btn onClick={() => ubah({ kodeTelegram: kodeBaru() })}><TelegramLogo size={18} aria-hidden="true" />Hubungkan Telegram {c.name}</Btn>)}
      <FormError>{err}</FormError>
      <div className="dialog-foot"><Btn onClick={onClose}>Batal</Btn>{(tujuan || demo) && <Btn kind="primary" onClick={tagih} disabled={kirim === 'jalan'}><TelegramLogo size={18} aria-hidden="true" />{kirim === 'jalan' ? 'Mengirim' : 'Kirim lewat Telegram'}</Btn>}<Btn kind={wa || tujuan || demo ? 'second' : 'primary'} onClick={copy}>Salin pesan</Btn>{wa && <a className={`btn ${tujuan ? 'second' : 'primary'}`} href={wa} target="_blank" rel="noreferrer" onClick={onClose}>Buka WhatsApp</a>}</div>
    </Dialog>
  )
}

/** Nama pembeli, menjadi tautan ke profilnya bila tersimpan sebagai pelanggan. */
export function Pelanggan({ nama }) {
  const c = cariPelanggan(useStore().db, nama)
  return c ? <a className="link" href={`#/pelanggan/${c.id}`}>{c.name}</a> : nama || 'Umum'
}

export const kapan = (h) => (h === null ? 'Tanpa tanggal' : h < 0 ? `Lewat ${-h} hari` : h === 0 ? 'Hari ini' : `${h} hari lagi`)

export default function Bills() {
  const { db, today } = useStore()
  const [pay, setPay] = useState(null)
  const [remind, setRemind] = useState(null)
  const bills = openBills(db, today)
  const part = (kind, title, note, empty) => {
    const rows = bills.filter((b) => b.kind === kind)
    return (
      <Panel title={title} note={rows.length ? `${rp(rows.reduce((s, b) => s + b.sisa, 0))} dari ${rows.length} nota. ${note}` : undefined}>
        <Table caption={title} rows={rows} rowKey={(b) => b.doc.id} empty={<Empty title={empty}>Nota yang belum lunas otomatis muncul di sini.</Empty>} cols={[
          { label: kind === 'piutang' ? 'Pembeli' : 'Supplier', main: true, cell: (b) => (b.kind === 'piutang' ? <Pelanggan nama={b.doc.customer} /> : b.doc.supplier) },
          { label: 'Nota', cell: (b) => <a className="link" href={`#/${kind === 'piutang' ? 'jual' : 'beli'}/${b.doc.id}`}>{b.doc.id}</a> },
          { label: 'Jatuh tempo', cell: (b) => <><Tag tone={b.status === 'terlambat' ? 'bad' : b.status === 'segera' ? 'warn' : ''}>{kapan(b.hari)}</Tag> {b.doc.due && <span className="date">{tgl(b.doc.due)}</span>}</> },
          { label: 'Sudah dibayar', num: true, cell: (b) => rp(b.dibayar) },
          { label: 'Sisa', num: true, cell: (b) => <b>{rp(b.sisa)}</b> },
          { label: 'Tindakan', hideLabel: true, cell: (b) => <>{kind === 'piutang' && <button type="button" className="link" onClick={() => setRemind(b)} aria-label={`Ingatkan ${b.doc.customer}`}>Ingatkan</button>}<button type="button" className="link" onClick={() => setPay(b)} aria-label={`${kind === 'piutang' ? 'Terima bayar' : 'Bayar'} nota ${b.doc.id}`}>{kind === 'piutang' ? 'Terima bayar' : 'Bayar'}</button></> },
        ]} />
      </Panel>
    )
  }
  return (
    <Page title="Utang dan piutang" desc="Diambil dari nota penjualan dan pembelian yang belum lunas.">
      {part('piutang', 'Piutang', 'Uangmu yang masih di pembeli.', 'Tidak ada piutang')}
      {part('utang', 'Utang', 'Yang harus kamu bayar ke supplier.', 'Tidak ada utang')}
      {pay && <Pay bill={pay} onClose={() => setPay(null)} />}
      {remind && <Remind bill={remind} onClose={() => setRemind(null)} />}
    </Page>
  )
}
