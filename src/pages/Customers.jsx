import { useState } from 'react'
import { ChatCircleDots, PencilSimple, Plus, WhatsappLogo } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Empty, Field, FormDialog, Money, Page, Panel, Qty, Search, Table, Tabs, Tag } from '../ui.jsx'
import { JENIS_PELANGGAN, gantiNamaPelanggan, openBills, profilPelanggan, removeItem, saveItem, waLink } from '../lib/laras.js'
import { num, rp, tgl } from '../lib/format.js'
import { Pay, Remind, kapan } from './Bills.jsx'
import { DocStatus } from './Sales.jsx'

const KOSONG = { name: '', phone: '', jenis: 'Perorangan', alamat: '', tempo: 0, batas: 0, note: '' }

function CustomerForm({ item, onClose }) {
  const { run } = useStore()
  const [f, setF] = useState({ ...KOSONG, ...item })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <FormDialog title={item ? 'Ubah pelanggan' : 'Tambah pelanggan'} submit="Simpan pelanggan" onClose={onClose}
      onSave={() => run((d) => {
        const n = saveItem(d, 'customers', f)
        return item && item.name !== f.name.trim() ? gantiNamaPelanggan(n, item.name, f.name.trim()) : n
      }, 'Pelanggan tersimpan.')}>
      <div className="form two">
        <Field label="Nama"><input value={f.name} onChange={set('name')} /></Field>
        <Field label="Jenis"><select value={f.jenis} onChange={set('jenis')}>{JENIS_PELANGGAN.map((j) => <option key={j}>{j}</option>)}</select></Field>
        <Field label="Nomor WhatsApp (boleh kosong)" hint="Untuk mengirim pengingat bayar."><input type="tel" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Alamat (boleh kosong)"><input value={f.alamat} onChange={set('alamat')} /></Field>
        <Field label="Tempo bayar (hari)" hint="Mengisi jatuh tempo di nota."><Qty value={f.tempo} onChange={(tempo) => setF({ ...f, tempo })} /></Field>
        <Field label="Batas piutang" hint="Nota memberi peringatan bila lewat. Nol berarti tanpa batas."><Money value={f.batas} onChange={(batas) => setF({ ...f, batas })} /></Field>
        <Field label="Catatan (boleh kosong)" className="full"><input value={f.note} onChange={set('note')} /></Field>
      </div>
      {item && <Btn kind="danger" onClick={() => { if (!run((d) => removeItem(d, 'customers', item.id), 'Pelanggan dihapus. Notanya tetap ada.')) { onClose(); location.hash = '#/pelanggan' } }}>Hapus dari daftar</Btn>}
    </FormDialog>
  )
}

/** Pindah antara daftar pelanggan dan percakapannya. */
export const TabPelanggan = ({ aktif }) => (
  <nav className="segmented" aria-label="Tampilan pelanggan">{[['daftar', 'Daftar', '#/pelanggan'], ['chat', 'Percakapan', '#/pelanggan/chat']].map(([k, t, href]) => <a key={k} href={href} aria-current={k === aktif ? 'page' : undefined}>{t}</a>)}</nav>
)

export function Customers() {
  const { db, today } = useStore()
  const [q, setQ] = useState('')
  const [show, setShow] = useState('semua')
  const [open, setOpen] = useState(false)
  const rows = db.customers.filter((c) => `${c.name} ${c.jenis ?? ''} ${c.note}`.toLowerCase().includes(q.trim().toLowerCase()))
    .map((c) => ({ ...c, ...profilPelanggan(db, c, today) })).filter((c) => show === 'semua' || c.sisa > 0).sort((a, b) => b.total - a.total)
  const add = <Btn kind="primary" onClick={() => setOpen(true)}><Plus size={18} weight="bold" aria-hidden="true" />Tambah pelanggan</Btn>
  return (
    <Page title="Pelanggan" desc="Tersambung dengan penjualan, kas, dan piutang. Klik namanya untuk melihat riwayat." actions={<><TabPelanggan aktif="daftar" />{add}</>}>
      <Panel>
        <div className="toolbar">
          <Search label="Cari pelanggan" value={q} onChange={setQ} />
          <Tabs label="Saring pelanggan" value={show} onChange={setShow} options={[['semua', 'Semua'], ['utang', 'Belum lunas']]} />
        </div>
        <Table caption="Daftar pelanggan" rows={rows} rowKey={(c) => c.id} empty={db.customers.length
          ? <Empty title="Tidak ada yang cocok" action={<Btn onClick={() => { setQ(''); setShow('semua') }}>Tampilkan semua</Btn>}>Coba nama atau saringan lain.</Empty>
          : <Empty title="Belum ada pelanggan" action={add}>Pilih "Simpan pelanggan baru" saat mencatat nota, atau tambahkan di sini.</Empty>} cols={[
          { label: 'Nama', main: true, cell: (c) => <><a className="link" href={`#/pelanggan/${c.id}`}>{c.name}</a><small className="block-note">{[c.jenis, c.note].filter(Boolean).join('. ')}</small></> },
          { label: 'Belanja terakhir', cell: (c) => (c.terakhir ? tgl(c.terakhir) : 'Belum pernah') },
          { label: 'Jumlah nota', num: true, cell: (c) => c.jumlah },
          { label: 'Total belanja', num: true, cell: (c) => rp(c.total) },
          { label: 'Belum dibayar', num: true, cell: (c) => (c.sisa ? <b className={c.telat ? 'bad' : ''}>{rp(c.sisa)}</b> : c.jumlah ? 'Lunas' : '-') },
          { label: 'Tindakan', hideLabel: true, cell: (c) => <><a className="link" href={`#/pelanggan/chat/${c.id}`} aria-label={`Chat dengan ${c.name}`}>Chat</a><a className="link" href={`#/jual/baru/${c.id}`} aria-label={`Catat nota untuk ${c.name}`}>Catat nota</a></> },
        ]} />
      </Panel>
      {open && <CustomerForm onClose={() => setOpen(false)} />}
    </Page>
  )
}

export function CustomerDetail({ id }) {
  const { db, today } = useStore()
  const [dlg, setDlg] = useState(null)
  const c = db.customers.find((x) => x.id === id)
  if (!c) return <Page title="Pelanggan tidak ditemukan"><Panel><Empty title="Pelanggan ini tidak ada di daftar" action={<Btn href="#/pelanggan">Buka daftar pelanggan</Btn>}>Mungkin sudah dihapus. Notanya tetap ada di Penjualan.</Empty></Panel></Page>
  const p = profilPelanggan(db, c, today)
  const bills = openBills(db, today)
  const wa = waLink(c.phone)
  const tutup = () => setDlg(null)
  return (
    <Page title={c.name} desc={[c.jenis, c.alamat, c.note].filter(Boolean).join('. ')} actions={<>
      {wa && <a className="btn second" href={wa} target="_blank" rel="noreferrer"><WhatsappLogo size={18} aria-hidden="true" />WhatsApp</a>}
      <Btn href={`#/pelanggan/chat/${c.id}`}><ChatCircleDots size={18} aria-hidden="true" />Percakapan</Btn>
      <Btn onClick={() => setDlg({ ubah: true })}><PencilSimple size={18} aria-hidden="true" />Ubah</Btn>
      <Btn kind="primary" href={`#/jual/baru/${c.id}`}>Catat penjualan</Btn>
    </>}>
      <dl className="figures">
        <div><dt>Total belanja</dt><dd>{rp(p.total)}</dd></div>
        <div><dt>Jumlah nota</dt><dd>{p.jumlah}</dd></div>
        <div><dt>Rata-rata per nota</dt><dd>{rp(p.jumlah ? p.total / p.jumlah : 0)}</dd></div>
        <div><dt>Belum dibayar{c.batas > 0 && `, batas ${rp(c.batas)}`}</dt><dd className={p.telat || (c.batas > 0 && p.sisa > c.batas) ? 'bad' : ''}>{rp(p.sisa)}</dd></div>
      </dl>
      {p.tagihan.length > 0 && <Panel title="Belum lunas" note={c.tempo > 0 ? `Tempo bayarnya ${num(c.tempo)} hari.` : undefined}>
        <Table caption="Nota belum lunas" rows={p.tagihan} rowKey={(b) => b.doc.id} cols={[
          { label: 'Nota', main: true, cell: (b) => <a className="link" href={`#/jual/${b.doc.id}`}>{b.doc.id}</a> },
          { label: 'Jatuh tempo', cell: (b) => <><Tag tone={b.status === 'terlambat' ? 'bad' : b.status === 'segera' ? 'warn' : ''}>{kapan(b.hari)}</Tag> {tgl(b.doc.due)}</> },
          { label: 'Sisa', num: true, cell: (b) => <b>{rp(b.sisa)}</b> },
          { label: 'Tindakan', hideLabel: true, cell: (b) => <><button type="button" className="link" onClick={() => setDlg({ ingat: b })}>Ingatkan</button><button type="button" className="link" onClick={() => setDlg({ bayar: b })}>Terima bayar</button></> },
        ]} />
      </Panel>}
      <div className="cols detail">
        <Panel title="Riwayat nota">
          <Table caption="Riwayat nota" limit={10} rows={p.nota} rowKey={(s) => s.id} empty={<Empty title="Belum ada nota">Catat penjualan pertama untuk pelanggan ini.</Empty>} cols={[
            { label: 'Nota', main: true, cell: (s) => <a className="link" href={`#/jual/${s.id}`}>{s.id}</a> },
            { label: 'Tanggal', cell: (s) => tgl(s.tgl) },
            { label: 'Barang', cell: (s) => s.items.map((i) => `${num(i.qty)} ${i.name}`).join(', ') },
            { label: 'Status', cell: (s) => <DocStatus doc={s} bills={bills} /> },
            { label: 'Total', num: true, cell: (s) => rp(s.total) },
          ]} />
        </Panel>
        <div className="stack">
          <Panel title="Yang sering dibeli">{p.sering.length ? <ul className="rank">{p.sering.slice(0, 5).map(([n, q]) => <li key={n}><span>{n}</span><b>{num(q)}</b></li>)}</ul> : <p className="calm">Belum ada.</p>}</Panel>
          <Panel title="Uang masuk dan keluar">{p.uang.length ? <ul className="rank">{p.uang.slice(0, 8).map((u) => <li key={u.id}><span>{u.kategori ?? (u.jenis === 'batal' ? 'Pembatalan nota' : `Bayar nota ${u.ref}`)}<small>{tgl(u.tgl)}, {u.metode}</small></span><b>{u.arah === 'masuk' ? '+' : '-'}{rp(u.jumlah)}</b></li>)}</ul> : <p className="calm">Belum ada uang yang berpindah.</p>}</Panel>
          {p.belanja.length > 0 && <Panel title="Belanja untuk pesanannya"><ul className="rank">{p.belanja.map((b) => <li key={b.id}><a className="link" href={`#/beli/${b.id}`}>{b.id}, {b.supplier}</a><b>{rp(b.total)}</b></li>)}</ul></Panel>}
        </div>
      </div>
      {dlg?.ubah && <CustomerForm item={c} onClose={tutup} />}
      {dlg?.bayar && <Pay bill={dlg.bayar} onClose={tutup} />}
      {dlg?.ingat && <Remind bill={dlg.ingat} onClose={tutup} />}
    </Page>
  )
}
