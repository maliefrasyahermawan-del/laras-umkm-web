import { useMemo, useState } from 'react'
import { ChatText, Minus, Plus, Printer, Trash } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Empty, Field, FormDialog, FormError, Money, Page, Panel, Qty, Search, Table, Tabs, Tag } from '../ui.jsx'
import { METODE, addSale, cariPelanggan, openBills, profilPelanggan, saleTotals, saleWarnings, stockStatus, usableMap, voidDoc } from '../lib/laras.js'
import { parseChat } from '../lib/chat.js'
import { cocokkan, fotoContoh } from '../lib/scan.js'
import { Scan } from '../Scan.jsx'
import { Pelanggan } from './Bills.jsx'
import { addDays, num, rp, tgl } from '../lib/format.js'

export const DocStatus = ({ doc, bills }) => {
  const b = bills.find((x) => x.doc.id === doc.id)
  return doc.batal ? <Tag>Batal</Tag> : b ? <Tag tone={b.status === 'terlambat' ? 'bad' : 'warn'}>Sisa {rp(b.sisa)}</Tag> : <Tag>Lunas</Tag>
}

export function Sales() {
  const { db, today } = useStore()
  const [q, setQ] = useState('')
  const [show, setShow] = useState('semua')
  const bills = openBills(db, today)
  const open = new Set(bills.map((b) => b.doc.id))
  const rows = db.sales.filter((s) =>
    (show === 'semua' || (show === 'belum' && open.has(s.id)) || (show === 'batal' && s.batal)) &&
    `${s.id} ${s.customer} ${s.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()),
  ).sort((a, b) => b.tgl.localeCompare(a.tgl) || b.id.localeCompare(a.id))
  return (
    <Page title="Penjualan" desc="Setiap nota mengurangi stok dan menambah kas atau piutang.">
      <Panel>
        <div className="toolbar">
          <Search label="Cari nota, pembeli, atau produk" value={q} onChange={setQ} />
          <Tabs label="Saring nota" value={show} onChange={setShow} options={[['semua', 'Semua'], ['belum', 'Belum lunas'], ['batal', 'Batal']]} />
        </div>
        <Table caption="Daftar nota penjualan" rows={rows} rowKey={(s) => s.id}
          empty={db.sales.length
            ? <Empty title="Tidak ada nota yang cocok" action={<Btn onClick={() => { setQ(''); setShow('semua') }}>Hapus pencarian</Btn>}>Ubah kata kunci atau saringan di atas.</Empty>
            : <Empty title="Belum ada penjualan" action={<Btn kind="primary" href="#/jual/baru">Catat penjualan</Btn>}>Nota pertama akan muncul di sini.</Empty>}
          cols={[
            { label: 'Nota', main: true, cell: (s) => <a className="link" href={`#/jual/${s.id}`}>{s.id}</a> },
            { label: 'Tanggal', cell: (s) => tgl(s.tgl) },
            { label: 'Barang', cell: (s) => s.items.map((i) => `${num(i.qty)} ${i.name}`).join(', ') },
            { label: 'Pembeli', cell: (s) => <Pelanggan nama={s.customer} /> },
            { label: 'Status', cell: (s) => <DocStatus doc={s} bills={bills} /> },
            { label: 'Total', num: true, cell: (s) => rp(s.total) },
          ]} />
      </Panel>
    </Page>
  )
}

const contohChat = (db) => {
  const [a, b] = db.products
  return `Halo kak, mau pesan 2 ${a.name.toLowerCase()}${b ? ` sama 1 ${b.name.toLowerCase()}` : ''} ya, atas nama Bu Rina. DP 50rb dulu, sisanya minggu depan pas diambil.`
}

/** Ringkasan pelanggan yang sedang dipilih di nota. */
function InfoPelanggan({ c }) {
  const { db, today } = useStore()
  const p = profilPelanggan(db, c, today)
  return (
    <p className={p.telat ? 'alert full' : 'info full'}>
      {p.jumlah ? `${p.jumlah} nota, terakhir ${tgl(p.terakhir)}. Sering beli ${p.sering[0][0]}.` : 'Belum pernah belanja.'}
      {p.sisa > 0 && ` Belum dibayar ${rp(p.sisa)}${p.telat ? ', ada yang lewat jatuh tempo' : ''}.`} <a className="link" href={`#/pelanggan/${c.id}`}>Buka profil</a>
    </p>
  )
}

export function SaleNew({ pelanggan }) {
  const { db, run, today, getDb } = useStore()
  const [mode, setMode] = useState('katalog')
  const [q, setQ] = useState('')
  const [chat, setChat] = useState('')
  const [chatNote, setChatNote] = useState(null)
  const [items, setItems] = useState([])
  const [f, setF] = useState(() => {
    const c = db.customers.find((x) => x.id === pelanggan)
    return { tgl: today, pembeli: c?.id ?? '', nama: '', telepon: '', discount: 0, bayar: 'lunas', paid: 0, due: addDays(today, c?.tempo || 7), metode: 'Tunai', source: 'Kasir' }
  })
  const [err, setErr] = useState(null)
  const set = (patch) => { setErr(null); setF({ ...f, ...patch }) }
  const stock = useMemo(() => usableMap(db, f.tgl), [db, f.tgl])
  const { subtotal, total } = saleTotals(items, f.discount)
  const paid = f.bayar === 'lunas' ? total : f.bayar === 'belum' ? 0 : f.paid
  const dipilih = db.customers.find((c) => c.id === f.pembeli)
  const customer = dipilih?.name ?? (f.pembeli ? f.nama : '')
  const draft = { ...f, items, paid, customer, telepon: f.pembeli === 'baru' ? f.telepon : '', simpanPelanggan: f.pembeli !== 'nama', due: paid < total ? f.due : null }
  /** Nama dari chat atau foto dicocokkan dulu dengan pelanggan yang sudah ada. */
  const kenali = (nama) => { const c = cariPelanggan(db, nama); return { pembeli: c?.id ?? (nama ? 'baru' : ''), nama: c ? '' : nama } }
  const pilihPembeli = (v) => { const c = db.customers.find((x) => x.id === v); set({ pembeli: v, ...(c?.tempo > 0 && { due: addDays(f.tgl || today, c.tempo) }) }) }
  const warnings = saleWarnings(db, draft)

  const change = (n, patch) => { setErr(null); setItems(items.map((x, i) => (i === n ? { ...x, ...patch } : x))) }
  const add = (p) => {
    const n = items.findIndex((i) => i.productId === p.id)
    if (n >= 0) change(n, { qty: items[n].qty + 1 })
    else { setErr(null); setItems([...items, { productId: p.id, qty: 1, price: p.price }]) }
  }
  const read = () => {
    const r = parseChat(chat, db.products, today)
    if (!r.items.length) return setChatNote({ bad: true, text: 'Belum ada barang yang terbaca. Pastikan chat memuat jumlah dan nama barang, misalnya "2 dimsum ayam".' })
    setItems(r.items.map(({ productId, text, qty, price, sure }) => ({ productId, text, qty, price, cek: !sure })))
    setF({ ...f, source: 'Tempel chat', ...kenali(r.customer), bayar: r.status === 'sebagian' ? 'sebagian' : r.status === 'belum' ? 'belum' : 'lunas', paid: r.paid, due: r.due ?? f.due })
    const t = r.items.reduce((s, i) => s + i.qty * i.price, 0)
    setChatNote({
      bad: r.statedTotal !== null && r.statedTotal !== t,
      text: `${r.items.length} barang terbaca.${r.statedTotal !== null && r.statedTotal !== t ? ` Total di chat ${rp(r.statedTotal)}, hitungan LARAS ${rp(t)}.` : ''}${r.status === 'tidak jelas' ? ' Status bayar tidak disebut, periksa bagian pembayaran.' : ' Periksa nota sebelum disimpan.'}`,
    })
  }
  const dariFoto = (r) => {
    const baru = r.items.map((i) => { const { item, sure } = cocokkan(i.nama, db.products); return { productId: item?.id ?? '', text: i.nama, qty: i.jumlah, price: i.harga || item?.price || 0, cek: !sure || !i.pas } })
    const t = baru.reduce((s, i) => s + i.qty * i.price, 0)
    const dp = r.dibayar && r.dibayar < t
    setErr(null)
    setItems(baru)
    setF({ ...f, source: 'Foto nota', ...kenali(r.nama), tgl: r.tgl ?? f.tgl, bayar: dp ? 'sebagian' : 'lunas', paid: dp ? r.dibayar : 0 })
    const beda = r.total && r.total !== t
    return { bad: beda, text: `${baru.length} barang terbaca.${beda ? ` Total di foto ${rp(r.total)}, hitungan LARAS ${rp(t)}.` : ''} Periksa nota sebelum disimpan.` }
  }
  const save = (e) => {
    e.preventDefault()
    const m = run((d) => addSale(d, draft), 'Nota tersimpan. Stok dan kas sudah ikut berubah.')
    if (m) setErr(m)
    else location.hash = `#/jual/${getDb().sales.at(-1).id}`
  }
  const cocok = db.products.filter((p) => `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q.trim().toLowerCase()))

  if (!db.products.length) return <Page title="Catat penjualan"><Panel><Empty title="Katalog masih kosong" action={<Btn kind="primary" href="#/produk/baru">Tambah produk</Btn>}>Nota mengambil harga dan stok dari katalog, jadi isi minimal satu produk dulu.</Empty></Panel></Page>
  return (
    <Page title="Catat penjualan">
      <form className="cols kasir" onSubmit={save}>
        <Panel>
          <Tabs label="Cara mengisi" value={mode} onChange={setMode} options={[['katalog', 'Pilih dari katalog'], ['chat', 'Tempel chat'], ['foto', 'Foto nota']]} />
          {mode === 'katalog' ? (
            <>
              <Search label="Cari nama atau kode produk" value={q} onChange={setQ} />
              <ul className="picker">
                {cocok.map((p) => {
                  const inCart = items.filter((i) => i.productId === p.id).reduce((s, i) => s + i.qty, 0)
                  const sisa = (stock.get(p.id) ?? 0) - inCart
                  return (
                    <li key={p.id}><button type="button" disabled={sisa <= 0} onClick={() => add(p)}>
                      <span>{p.name}<small className={stockStatus(sisa, p.min) === 'aman' ? '' : 'warn'}>{sisa > 0 ? `Sisa ${num(sisa)}` : 'Stok habis'}</small></span><b>{rp(p.price)}</b>
                    </button></li>
                  )
                })}
              </ul>
              {!cocok.length && <p className="calm">Tidak ada produk bernama "{q}".</p>}
            </>
          ) : mode === 'foto' ? (
            <Scan products={db.products} onRead={dariFoto} contoh={() => fotoContoh({ judul: db.usaha.name, nama: 'Bu Rina', tgl: today, items: db.products.slice(0, 3).map((p, i) => ({ name: p.name, qty: i + 1, price: p.price })) })} />
          ) : (
            <div className="form chat">
              <Field label="Chat dari WhatsApp atau Instagram"><textarea rows="7" value={chat} onChange={(e) => setChat(e.target.value)} /></Field>
              <div className="actions">
                <Btn kind="primary" onClick={read} disabled={!chat.trim()}><ChatText size={18} aria-hidden="true" />Baca pesanan</Btn>
                <Btn onClick={() => setChat(contohChat(db))}>Pakai contoh chat</Btn>
              </div>
              <div role="status">{chatNote && <p className={chatNote.bad ? 'alert' : 'info'}>{chatNote.text}</p>}</div>
              <p className="note">Dibaca langsung di browser dengan aturan kata, tidak dikirim ke mana pun.</p>
            </div>
          )}
        </Panel>

        {items.length > 0 && <button type="button" className="btn primary to-nota no-print" onClick={() => document.querySelector('.nota').scrollIntoView()}>Lihat nota, {num(items.reduce((s, i) => s + i.qty, 0))} barang<b>{rp(total)}</b></button>}
        <Panel title="Nota" className="nota">
          {items.length ? (
            <ul className="lines">
              {items.map((i, n) => {
                const p = db.products.find((x) => x.id === i.productId)
                const name = p?.name ?? i.text
                return (
                  <li key={n}>
                    {i.cek || !p ? (
                      <Field label={`Terbaca: "${i.text}"`} hint={p ? 'Tebakan LARAS, pastikan benar.' : 'Pilih produk yang dimaksud.'}>
                        <select value={i.productId} onChange={(e) => change(n, { productId: e.target.value, price: db.products.find((x) => x.id === e.target.value)?.price ?? 0, cek: true })}>
                          <option value="">Pilih produk</option>{db.products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                      </Field>
                    ) : <strong>{name}</strong>}
                    <div className="line-row">
                      <span className="stepper">
                        <button type="button" className="icon-btn" aria-label={`Kurangi ${name}`} onClick={() => (i.qty > 1 ? change(n, { qty: i.qty - 1 }) : setItems(items.filter((_, k) => k !== n)))}><Minus size={16} /></button>
                        <Qty value={i.qty} onChange={(qty) => change(n, { qty })} aria-label={`Jumlah ${name}`} />
                        <button type="button" className="icon-btn" aria-label={`Tambah ${name}`} onClick={() => change(n, { qty: i.qty + 1 })}><Plus size={16} /></button>
                      </span>
                      <Money value={i.price} onChange={(price) => change(n, { price })} aria-label={`Harga satuan ${name}`} />
                      <button type="button" className="icon-btn" aria-label={`Hapus ${name}`} onClick={() => setItems(items.filter((_, k) => k !== n))}><Trash size={18} /></button>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : <p className="calm">Pilih produk di katalog, tempel chat, atau baca foto nota.</p>}

          <div className="form two">
            <Field label="Tanggal"><input type="date" value={f.tgl} max={today} onChange={(e) => set({ tgl: e.target.value })} /></Field>
            <Field label="Pembeli"><select value={f.pembeli} onChange={(e) => pilihPembeli(e.target.value)}>
              <option value="">Tanpa nama</option><option value="nama">Tulis nama saja</option><option value="baru">Simpan pelanggan baru</option>
              {db.customers.length > 0 && <optgroup label="Pelanggan tersimpan">{db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>}
            </select></Field>
            {(f.pembeli === 'nama' || f.pembeli === 'baru') && <Field label="Nama pembeli" className={f.pembeli === 'nama' ? 'full' : ''} hint={f.pembeli === 'nama' ? 'Hanya tertulis di nota, tidak masuk daftar pelanggan.' : undefined}><input value={f.nama} onChange={(e) => set({ nama: e.target.value })} autoComplete="off" /></Field>}
            {f.pembeli === 'baru' && <Field label="Nomor telepon (boleh kosong)"><input type="tel" value={f.telepon} onChange={(e) => set({ telepon: e.target.value })} autoComplete="off" /></Field>}
            {dipilih && <InfoPelanggan c={dipilih} />}
            <Field label="Potongan"><Money value={f.discount} onChange={(discount) => set({ discount })} /></Field>
            <Field label="Cara bayar"><select value={f.metode} onChange={(e) => set({ metode: e.target.value })}>{METODE.map((m) => <option key={m}>{m}</option>)}</select></Field>
          </div>
          <Tabs label="Status bayar" value={f.bayar} onChange={(bayar) => set({ bayar })} options={[['lunas', 'Lunas'], ['sebagian', 'Bayar sebagian'], ['belum', 'Belum bayar']]} />
          {f.bayar !== 'lunas' && (
            <div className="form two">
              {f.bayar === 'sebagian' && <Field label="Sudah dibayar"><Money value={f.paid} onChange={(v) => set({ paid: v })} /></Field>}
              <Field label="Jatuh tempo"><input type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} /></Field>
            </div>
          )}
          {warnings.length > 0 && <div className="alert"><b>Periksa dulu</b><ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
          <dl className="statement">
            {f.discount > 0 && <><div><dt>Nilai barang</dt><dd>{rp(subtotal)}</dd></div><div><dt>Potongan</dt><dd>{rp(-f.discount)}</dd></div></>}
            <div className="total"><dt>Total</dt><dd>{rp(total)}</dd></div>
            {paid < total && <div><dt>Menjadi piutang</dt><dd>{rp(total - paid)}</dd></div>}
          </dl>
          <FormError>{err}</FormError>
          <Btn kind="primary big block" type="submit" disabled={!items.length}>Simpan nota</Btn>
        </Panel>
      </form>
    </Page>
  )
}

const JENIS = { jual: 'terjual', beli: 'dibeli', batal: 'dibatalkan', produksi: 'produksi' }

/** Bukti bahwa satu nota mengubah semua buku. */
export function Effects({ db, doc, bills }) {
  const moves = db.moves.filter((m) => m.doc === doc.id)
  const pays = db.payments.filter((p) => p.ref === doc.id || p.id === `${doc.id}/batal`)
  const bill = bills.find((b) => b.doc.id === doc.id)
  const name = (m) => (m.kind === 'material' ? db.materials : db.products).find((x) => x.id === m.refId)
  return (
    <div className="effects">
      <div><h3>Stok</h3><ul>{moves.map((m, i) => <li key={i}><span>{name(m)?.name}<small>{JENIS[m.type]}, {tgl(m.tgl)}{m.exp ? `, baik sampai ${tgl(m.exp)}` : ''}</small></span><b>{m.qty > 0 ? '+' : ''}{num(m.qty)} {name(m)?.unit ?? 'pcs'}</b></li>)}</ul></div>
      <div><h3>Kas</h3>{pays.length ? <ul>{pays.map((p) => <li key={p.id}><span>{p.metode}<small>{tgl(p.tgl)}</small></span><b>{p.arah === 'masuk' ? '+' : '-'}{rp(p.jumlah)}</b></li>)}</ul> : <p className="calm">Belum ada uang yang berpindah.</p>}</div>
      {bill && <div><h3>{bill.kind === 'piutang' ? 'Piutang' : 'Utang'}</h3><ul><li><span>Sisa<small>jatuh tempo {tgl(doc.due)}</small></span><b>{rp(bill.sisa)}</b></li></ul><Btn href="#/tagihan">Catat pelunasan</Btn></div>}
    </div>
  )
}

export function VoidButton({ doc }) {
  const { run, today } = useStore()
  const [open, setOpen] = useState(false)
  if (doc.batal) return null
  return (
    <>
      <Btn kind="danger" onClick={() => setOpen(true)}>Batalkan nota</Btn>
      {open && <FormDialog title={`Batalkan nota ${doc.id}?`} submit="Batalkan nota" danger onClose={() => setOpen(false)} onSave={() => run((d) => voidDoc(d, doc.id, today), `Nota ${doc.id} dibatalkan.`)}>
        <p>Stok dan uang yang sudah tercatat akan dikembalikan lewat catatan balik tertanggal hari ini. Notanya tetap tersimpan dengan tanda batal.</p>
      </FormDialog>}
    </>
  )
}

export function SaleDetail({ id }) {
  const { db, today } = useStore()
  const s = db.sales.find((x) => x.id === id)
  if (!s) return <Page title="Nota tidak ditemukan"><Panel><Empty title={`Tidak ada nota ${id}`} action={<Btn href="#/jual">Buka daftar nota</Btn>}>Periksa kembali nomor notanya.</Empty></Panel></Page>
  const bills = openBills(db, today)
  const sisa = bills.find((b) => b.doc.id === id)?.sisa ?? 0
  const laba = s.total - s.items.reduce((t, i) => t + i.qty * i.cost, 0)
  return (
    <Page title={`Nota ${s.id}`} actions={<><VoidButton doc={s} /><Btn onClick={() => print()}><Printer size={18} aria-hidden="true" />Cetak</Btn><Btn kind="primary" href="#/jual/baru">Nota berikutnya</Btn></>}>
      <div className="cols detail">
        <section className="panel receipt">
          <h2>{db.usaha.name}</h2>
          {db.usaha.location && <p className="note">{db.usaha.location}</p>}
          <p className="receipt-meta"><span>{s.id}</span><span>{tgl(s.tgl)}</span></p>
          {s.customer && <p>Untuk <Pelanggan nama={s.customer} /></p>}
          {s.batal && <p className="form-error">Nota ini dibatalkan pada {tgl(s.batal)}.</p>}
          <ul>{s.items.map((i) => <li key={i.productId}><span>{i.name}<small>{num(i.qty)} x {rp(i.price)}</small></span><b>{rp(i.qty * i.price)}</b></li>)}</ul>
          <dl className="statement">
            {s.discount > 0 && <div><dt>Potongan</dt><dd>{rp(-s.discount)}</dd></div>}
            <div className="total"><dt>Total</dt><dd>{rp(s.total)}</dd></div>
            {sisa > 0 && <><div><dt>Sudah dibayar</dt><dd>{rp(s.total - sisa)}</dd></div><div><dt>Sisa, jatuh tempo {tgl(s.due)}</dt><dd>{rp(sisa)}</dd></div></>}
            {!sisa && !s.batal && <div><dt>Status</dt><dd>Lunas</dd></div>}
          </dl>
        </section>
        <Panel title="Yang ikut berubah" note={s.batal ? undefined : `Untung kotor nota ini ${rp(laba)}, dihitung dari modal saat dijual. Sumber: ${s.source.toLowerCase()}.`} className="no-print">
          <Effects db={db} doc={s} bills={bills} />
        </Panel>
      </div>
    </Page>
  )
}
