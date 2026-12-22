import { useState } from 'react'
import { Camera, Plus, Trash } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Empty, Field, FormError, Money, Page, Panel, Qty, Search, Table, Tabs } from '../ui.jsx'
import { METODE, addPurchase, openBills, priceImpact, purchasePrices } from '../lib/laras.js'
import { addDays, num, pct, rp, tgl } from '../lib/format.js'
import { cocokkan, fotoContoh } from '../lib/scan.js'
import { Scan } from '../Scan.jsx'
import { Pelanggan } from './Bills.jsx'
import { DocStatus, Effects, VoidButton } from './Sales.jsx'

export function Purchases() {
  const { db, today } = useStore()
  const [q, setQ] = useState('')
  const bills = openBills(db, today)
  const rows = db.purchases.filter((p) => `${p.id} ${p.supplier} ${p.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => b.tgl.localeCompare(a.tgl) || b.id.localeCompare(a.id))
  const add = <Btn kind="primary" href="#/beli/baru"><Plus size={18} weight="bold" aria-hidden="true" />Catat pembelian</Btn>
  return (
    <Page title="Pembelian" desc="Belanja menambah stok dan memperbarui harga bahan, lalu modal produk dihitung ulang." actions={add}>
      <Panel>
        <div className="toolbar"><Search label="Cari nota, supplier, atau bahan" value={q} onChange={setQ} /></div>
        <Table caption="Daftar nota pembelian" rows={rows} rowKey={(p) => p.id}
          empty={db.purchases.length ? <Empty title="Tidak ada nota yang cocok" action={<Btn onClick={() => setQ('')}>Hapus pencarian</Btn>}>Coba kata kunci lain.</Empty> : <Empty title="Belum ada pembelian" action={add}>Catat belanja bahan agar stok dan modal produk terisi.</Empty>}
          cols={[
            { label: 'Nota', main: true, cell: (p) => <a className="link" href={`#/beli/${p.id}`}>{p.id}</a> },
            { label: 'Tanggal', cell: (p) => tgl(p.tgl) },
            { label: 'Isi', cell: (p) => p.items.map((i) => `${num(i.qty)} ${i.unit} ${i.name}`).join(', ') },
            { label: 'Supplier', cell: (p) => p.supplier },
            { label: 'Status', cell: (p) => <DocStatus doc={p} bills={bills} /> },
            { label: 'Total', num: true, cell: (p) => rp(p.total) },
          ]} />
      </Panel>
    </Page>
  )
}

/** Tabel modal dan margin sebelum dan sesudah harga berubah. */
export function ImpactTable({ impact, picked, onPick }) {
  return (
    <Table caption="Dampak perubahan harga pada produk" rows={impact} rowKey={(i) => i.product.id} cols={[
      { label: 'Produk', main: true, cell: (i) => i.product.name },
      { label: 'Modal', num: true, cell: (i) => <>{rp(i.before)} <span className="to">jadi</span> <b>{rp(i.after)}</b></> },
      { label: 'Margin', num: true, cell: (i) => <>{pct(i.marginBefore)} <span className="to">jadi</span> <b className={i.marginAfter < i.marginBefore ? 'bad' : ''}>{pct(i.marginAfter)}</b></> },
      ...(onPick ? [{ label: 'Jaga margin', cell: (i) => i.suggested > i.product.price
        ? <label className="check"><input type="checkbox" checked={picked.has(i.product.id)} onChange={() => onPick(i.product.id)} />Jual {rp(i.suggested)}</label>
        : <span className="note">Harga tetap</span> }] : []),
    ]} />
  )
}

/** Terapkan harga jual saran untuk produk yang dipilih. */
export const applyPrices = (db, impact, picked) => ({
  ...db,
  products: db.products.map((p) => (picked.has(p.id) ? { ...p, price: impact.find((i) => i.product.id === p.id)?.suggested ?? p.price } : p)),
})

export function PurchaseNew() {
  const { db, run, today, getDb } = useStore()
  const [items, setItems] = useState([{ key: '', qty: 0, price: 0 }])
  const [f, setF] = useState({ tgl: today, supplierId: db.suppliers[0]?.id ?? '', bayar: 'lunas', paid: 0, due: addDays(today, 14), metode: 'Transfer', untuk: '' })
  const [picked, setPicked] = useState(new Set())
  const [err, setErr] = useState(null)
  const [foto, setFoto] = useState(false)
  const set = (patch) => { setErr(null); setF({ ...f, ...patch }) }
  const change = (n, patch) => { setErr(null); setItems(items.map((x, i) => (i === n ? { ...x, ...patch } : x))) }

  const bahan = db.materials.filter((m) => m.supplierId === f.supplierId)
  const barang = db.products.filter((p) => p.costMode !== 'resep')
  const lines = items.filter((i) => i.key).map((i) => ({ kind: i.key.split(':')[0], refId: i.key.slice(i.key.indexOf(':') + 1), qty: i.qty, price: i.price, exp: i.exp }))
  const total = Math.round(lines.reduce((s, i) => s + i.qty * i.price, 0))
  const paid = f.bayar === 'lunas' ? total : f.bayar === 'belum' ? 0 : f.paid
  const prices = purchasePrices(db, lines)
  const impact = priceImpact(db, prices)
  const changed = db.materials.filter((m) => prices[m.id])
  const toggle = (id) => { const s = new Set(picked); if (!s.delete(id)) s.add(id); setPicked(s) }

  const dariFoto = (r) => {
    const sup = cocokkan(r.nama, db.suppliers).item?.id ?? f.supplierId
    const list = [...db.materials.filter((m) => m.supplierId === sup).map((m) => ({ ...m, key: `material:${m.id}` })), ...barang.map((p) => ({ ...p, key: `product:${p.id}` }))]
    const baru = r.items.map((i) => ({ key: cocokkan(i.nama, list).item?.key ?? '', text: i.nama, qty: i.jumlah, price: i.harga }))
    set({ supplierId: sup, tgl: r.tgl ?? f.tgl })
    setItems(baru)
    setPicked(new Set())
    const kosong = baru.filter((i) => !i.key).length
    const t = baru.reduce((s, i) => s + i.qty * i.price, 0)
    const beda = r.total && r.total !== t
    return { bad: kosong > 0 || beda, text: `${baru.length} baris terbaca.${kosong ? ` ${kosong} belum dikenali, pilih bahannya sendiri.` : ''}${beda ? ` Total di foto ${rp(r.total)}, hitungan LARAS ${rp(t)}.` : ''} Periksa sebelum disimpan.` }
  }
  const save = (e) => {
    e.preventDefault()
    const m = run((d) => applyPrices(addPurchase(d, { ...f, items: lines, paid, due: paid < total ? f.due : null }), impact, picked), 'Pembelian tersimpan. Stok, kas, dan modal produk sudah ikut berubah.')
    if (m) setErr(m)
    else location.hash = `#/beli/${getDb().purchases.at(-1).id}`
  }
  const contoh = () => {
    const isi = [...bahan, ...barang].slice(0, 3)
    return fotoContoh({ judul: db.suppliers.find((s) => s.id === f.supplierId).name, tgl: today, items: isi.map((x, n) => ({ name: x.name, qty: n + 2, price: Math.round((x.price && x.unit ? x.price : x.cost) * 1.1 / 500) * 500 })) })
  }
  if (!db.suppliers.length) return <Page title="Catat pembelian"><Panel><Empty title="Belum ada supplier" action={<Btn kind="primary" href="#/supplier">Tambah supplier</Btn>}>Daftarkan tempat belanja dan bahannya dulu.</Empty></Panel></Page>
  return (
    <Page title="Catat pembelian" actions={<Btn aria-expanded={foto} onClick={() => setFoto(!foto)}><Camera size={18} aria-hidden="true" />{foto ? 'Tutup foto' : 'Isi dari foto nota'}</Btn>}>
      {foto && <Panel title="Baca foto nota belanja"><Scan onRead={dariFoto} contoh={contoh} /></Panel>}
      <form className="stack" onSubmit={save}>
        <Panel>
          <div className="form three">
            <Field label="Supplier"><select value={f.supplierId} onChange={(e) => { set({ supplierId: e.target.value }); setItems([{ key: '', qty: 0, price: 0 }]); setPicked(new Set()) }}>{db.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Tanggal"><input type="date" value={f.tgl} max={today} onChange={(e) => set({ tgl: e.target.value })} /></Field>
            <Field label="Cara bayar"><select value={f.metode} onChange={(e) => set({ metode: e.target.value })}>{METODE.map((m) => <option key={m}>{m}</option>)}</select></Field>
            {db.customers.length > 0 && <Field label="Untuk pesanan pelanggan (boleh kosong)"><select value={f.untuk} onChange={(e) => set({ untuk: e.target.value })}><option value="">Stok biasa</option>{db.customers.map((c) => <option key={c.id}>{c.name}</option>)}</select></Field>}
          </div>
          <h2 className="sub">Yang dibeli</h2>
          {!bahan.length && !barang.length && <p className="alert">Supplier ini belum punya bahan. <a className="link" href="#/supplier">Tambah bahan dulu</a>.</p>}
          <ul className="buy-lines">
            {items.map((i, n) => {
              const [kind, ...rest] = i.key.split(':')
              const ref = i.key && (kind === 'material' ? db.materials : db.products).find((x) => x.id === rest.join(':'))
              const old = ref && (kind === 'material' ? ref.price : ref.cost)
              return (
                <li key={n}>
                  <Field label="Bahan atau barang" hint={i.text ? `Di foto: ${i.text}` : undefined}><select value={i.key} onChange={(e) => {
                    const [k, ...r] = e.target.value.split(':')
                    const x = (k === 'material' ? db.materials : db.products).find((y) => y.id === r.join(':'))
                    change(n, { key: e.target.value, exp: undefined, price: i.text && i.price ? i.price : x ? (k === 'material' ? x.price : x.cost) : 0 })
                  }}>
                    <option value="">Pilih</option>
                    {bahan.length > 0 && <optgroup label="Bahan dari supplier ini">{bahan.map((m) => <option key={m.id} value={`material:${m.id}`}>{m.name}</option>)}</optgroup>}
                    {barang.length > 0 && <optgroup label="Barang jual kembali">{barang.map((p) => <option key={p.id} value={`product:${p.id}`}>{p.name}</option>)}</optgroup>}
                  </select></Field>
                  <Field label={`Jumlah${ref ? ` (${ref.unit ?? 'pcs'})` : ''}`}><Qty value={i.qty} onChange={(qty) => change(n, { qty })} /></Field>
                  <Field label="Harga satuan" hint={old > 0 && i.price > 0 && i.price !== old ? `${i.price > old ? 'Naik' : 'Turun'} ${pct(Math.abs(i.price - old) / old)} dari ${rp(old)}` : ref ? 'Sama dengan catatan terakhir' : undefined}><Money value={i.price} onChange={(price) => change(n, { price })} /></Field>
                  {ref?.shelf > 0 && <Field label="Baik sampai" className="exp" hint="Dari masa simpan. Ubah bila kemasannya lain."><input type="date" value={i.exp ?? (f.tgl && addDays(f.tgl, ref.shelf))} onChange={(e) => change(n, { exp: e.target.value })} /></Field>}
                  {items.length > 1 && <button type="button" className="icon-btn" aria-label={`Hapus baris ${n + 1}`} onClick={() => setItems(items.filter((_, k) => k !== n))}><Trash size={18} /></button>}
                </li>
              )
            })}
          </ul>
          <Btn onClick={() => setItems([...items, { key: '', qty: 0, price: 0 }])}><Plus size={16} aria-hidden="true" />Tambah baris</Btn>
        </Panel>

        {impact.length > 0 && (
          <Panel className="impact" title={`${impact.length} produk ikut berubah modalnya`} note={`${changed.map((m) => `${m.name} ${prices[m.id] > m.price ? 'naik' : 'turun'} ${pct(Math.abs(prices[m.id] - m.price) / m.price)}`).join(', ')}. Centang bila harga jual mau disesuaikan sekalian.`}>
            <ImpactTable impact={impact} picked={picked} onPick={toggle} />
          </Panel>
        )}

        <Panel>
          <div className="pay">
            <div>
              <Tabs label="Status bayar" value={f.bayar} onChange={(bayar) => set({ bayar })} options={[['lunas', 'Lunas'], ['sebagian', 'Bayar sebagian'], ['belum', 'Tempo']]} />
              {f.bayar !== 'lunas' && <div className="form two">
                {f.bayar === 'sebagian' && <Field label="Sudah dibayar"><Money value={f.paid} onChange={(v) => set({ paid: v })} /></Field>}
                <Field label="Jatuh tempo"><input type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} /></Field>
              </div>}
            </div>
            <div>
              <dl className="statement"><div className="total"><dt>Total belanja</dt><dd>{rp(total)}</dd></div>{paid < total && <div><dt>Menjadi utang</dt><dd>{rp(total - paid)}</dd></div>}</dl>
              <FormError>{err}</FormError>
              <Btn kind="primary big block" type="submit" disabled={!lines.length}>{picked.size ? `Simpan dan ubah ${picked.size} harga jual` : 'Simpan pembelian'}</Btn>
            </div>
          </div>
        </Panel>
      </form>
    </Page>
  )
}

export function PurchaseDetail({ id }) {
  const { db, today } = useStore()
  const p = db.purchases.find((x) => x.id === id)
  if (!p) return <Page title="Nota tidak ditemukan"><Panel><Empty title={`Tidak ada nota ${id}`} action={<Btn href="#/beli">Buka daftar pembelian</Btn>}>Periksa kembali nomor notanya.</Empty></Panel></Page>
  const bills = openBills(db, today)
  return (
    <Page title={`Pembelian ${p.id}`} desc={`${p.supplier}, ${tgl(p.tgl)}`} actions={<><VoidButton doc={p} /><Btn kind="primary" href="#/stok/bahan">Lihat stok bahan</Btn></>}>
      <div className="cols detail">
        <section className="panel receipt">
          <h2>Rincian belanja</h2>
          {p.untuk && <p>Untuk pesanan <Pelanggan nama={p.untuk} /></p>}
          {p.batal && <p className="form-error">Dibatalkan pada {tgl(p.batal)}. Harga bahan terakhir tidak ikut kembali, ubah di menu Supplier bila perlu.</p>}
          <ul>{p.items.map((i, n) => <li key={n}><span>{i.name}<small>{num(i.qty)} {i.unit} x {rp(i.price)}{i.exp ? `, baik sampai ${tgl(i.exp)}` : ''}</small></span><b>{rp(i.qty * i.price)}</b></li>)}</ul>
          <dl className="statement"><div className="total"><dt>Total</dt><dd>{rp(p.total)}</dd></div></dl>
        </section>
        <Panel title="Yang ikut berubah" className="no-print"><Effects db={db} doc={p} bills={bills} /></Panel>
      </div>
    </Page>
  )
}
