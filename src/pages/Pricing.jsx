import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, CostEditor, Dialog, Empty, Field, FormError, Money, Page, Panel, Tabs, Tag } from '../ui.jsx'
import { MARGIN_TIPIS, margin, priceForMargin, priceImpact, saveItem, unitCost } from '../lib/laras.js'
import { pct, rp, tgl } from '../lib/format.js'
import { ImpactTable, applyPrices } from './Purchases.jsx'

const MAKS = 10

function Simulator({ product }) {
  const { db, run, today } = useStore()
  const base = unitCost(db, product)
  const [price, setPrice] = useState(product.price)
  const [cost, setCost] = useState(base)
  const [qty, setQty] = useState(50)
  const [err, setErr] = useState(null)
  const m = margin(price, cost)
  const top = Math.max(product.price, base) * 2
  const mats = product.costMode === 'resep' ? product.recipe.map((r) => { const x = db.materials.find((y) => y.id === r.materialId); return [x.name, x.price * r.qty] }) : []
  const parts = [...mats, ...(product.costMode === 'resep' ? [['Upah', product.labor], ['Biaya lain', product.overhead]] : [['Harga beli', product.cost]])].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const saved = db.scenarios.filter((s) => s.productId === product.id)
  return (
    <Panel title={product.name} note={`Sekarang dijual ${rp(product.price)} dengan modal ${rp(base)}.`}>
      <div className="sim">
        <label className="slider"><span>Harga jual <b>{rp(price)}</b></span><input type="range" min="0" max={Math.ceil(top / 1000) * 1000} step="500" value={price} onChange={(e) => setPrice(Number(e.target.value))} /></label>
        <label className="slider"><span>Modal per produk <b>{rp(cost)}</b></span><input type="range" min="0" max={Math.ceil(top / 1000) * 1000} step="100" value={cost} onChange={(e) => setCost(Number(e.target.value))} /></label>
        <label className="slider"><span>Jumlah terjual <b>{qty} pcs</b></span><input type="range" min="1" max="500" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></label>
      </div>
      <dl className="figures" aria-live="polite">
        <div><dt>Margin</dt><dd className={m < MARGIN_TIPIS ? 'bad' : ''}>{price ? pct(m) : 'Tidak ada'}</dd></div>
        <div><dt>{price < cost ? 'Rugi per produk' : 'Untung per produk'}</dt><dd className={price < cost ? 'bad' : ''}>{rp(Math.abs(price - cost))}</dd></div>
        <div><dt>{price < cost ? 'Total rugi' : 'Total untung'} dari {qty} pcs</dt><dd className={price < cost ? 'bad' : ''}>{rp(Math.abs(price - cost) * qty)}</dd></div>
      </dl>
      <div className="chips" role="group" aria-label="Pakai target margin"><span>Target margin</span>{[0.3, 0.4, 0.5].map((t) => <Btn key={t} onClick={() => setPrice(priceForMargin(cost, t))}>{pct(t)} di {rp(priceForMargin(cost, t))}</Btn>)}</div>
      <FormError>{err}</FormError>
      <div className="actions">
        <Btn kind="primary" disabled={price === product.price || price <= 0} onClick={() => setErr(run((d) => ({ ...d, products: d.products.map((p) => (p.id === product.id ? { ...p, price } : p)) }), `Harga ${product.name} sekarang ${rp(price)}.`))}>Pakai harga ini di katalog</Btn>
        <Btn onClick={() => setErr(run((d) => {
          if (d.scenarios.length >= MAKS) throw new Error(`Simpanan sudah penuh (${MAKS}). Hapus salah satu dulu.`)
          return { ...d, scenarios: [...d.scenarios, { id: crypto.randomUUID(), productId: product.id, price, cost, qty, tgl: today }] }
        }, 'Simulasi disimpan.'))}>Simpan simulasi</Btn>
        <Btn onClick={() => { setPrice(product.price); setCost(base); setQty(50) }}>Kembalikan</Btn>
      </div>
      <div className="cols even gap-top">
        <div><h3>Modalnya untuk apa saja</h3><ul className="share">{parts.map(([k, v]) => <li key={k}><span>{k}</span><b>{rp(v)}</b><i style={{ width: `${(v / base) * 100}%` }} aria-hidden="true" /></li>)}</ul></div>
        <div><h3>Simulasi tersimpan</h3>{saved.length ? <ul className="needs">{saved.map((s) => <li key={s.id}><button type="button" className="link" onClick={() => { setPrice(s.price); setCost(s.cost); setQty(s.qty) }}>{rp(s.price)}, margin {pct(margin(s.price, s.cost))}</button><small>{tgl(s.tgl)}</small><button type="button" className="link" aria-label={`Hapus simulasi ${rp(s.price)}`} onClick={() => run((d) => ({ ...d, scenarios: d.scenarios.filter((x) => x.id !== s.id) }))}>Hapus</button></li>)}</ul> : <p className="calm">Simpan untuk membandingkan beberapa harga. Harga di katalog tidak berubah.</p>}</div>
      </div>
    </Panel>
  )
}

function MaterialShock() {
  const { db, run, today } = useStore()
  const used = db.materials.filter((m) => db.products.some((p) => p.costMode === 'resep' && p.recipe.some((r) => r.materialId === m.id)))
  const [id, setId] = useState(used[0]?.id)
  const mat = db.materials.find((m) => m.id === id)
  const [price, setPrice] = useState(mat ? Math.round(mat.price * 1.1) : 0)
  const [picked, setPicked] = useState(new Set())
  const [err, setErr] = useState(null)
  if (!mat) return <Panel><Empty title="Belum ada resep" action={<Btn href="#/produk">Buka katalog</Btn>}>Simulasi ini butuh produk yang memakai resep bahan.</Empty></Panel>
  const impact = price > 0 ? priceImpact(db, { [id]: price }) : []
  const toggle = (p) => { const s = new Set(picked); if (!s.delete(p)) s.add(p); setPicked(s) }
  const cheaper = db.materials.find((m) => m.id !== id && m.name.toLowerCase() === mat.name.toLowerCase() && m.unit === mat.unit && m.price < price)
  const diff = (price - mat.price) / mat.price
  return (
    <Panel title="Kalau harga bahan berubah" note={`Harga ${mat.name} sekarang ${rp(mat.price)} per ${mat.unit}.`}>
      <div className="form two">
        <Field label="Bahan"><select value={id} onChange={(e) => { setId(e.target.value); setPrice(Math.round(db.materials.find((m) => m.id === e.target.value).price * 1.1)); setPicked(new Set()) }}>{used.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        <Field label="Harga barunya" hint={diff ? `${diff > 0 ? 'Naik' : 'Turun'} ${pct(Math.abs(diff))}` : 'Sama dengan sekarang'}><Money value={price} onChange={(v) => { setPrice(v); setPicked(new Set()) }} /></Field>
      </div>
      {cheaper && <p className="info">{db.suppliers.find((s) => s.id === cheaper.supplierId)?.name} menjual {cheaper.name} {rp(cheaper.price)} per {cheaper.unit}, lebih murah {rp(price - cheaper.price)}.</p>}
      {impact.length ? <ImpactTable impact={impact} picked={picked} onPick={toggle} /> : <p className="calm">Ubah harganya untuk melihat dampaknya.</p>}
      <FormError>{err}</FormError>
      {picked.size > 0 && <Btn kind="primary" onClick={() => { const e = run((d) => applyPrices(d, impact, picked), `Harga jual ${picked.size} produk diperbarui.`); setErr(e); if (!e) setPicked(new Set()) }}>Terapkan {picked.size} harga jual</Btn>}
      <p className="note">Ini simulasi. Harga bahan baru berubah saat kamu mencatat pembelian atau mengubahnya di menu Supplier. Dihitung {tgl(today)}.</p>
    </Panel>
  )
}

const KOSONG = { name: '', sku: '', category: '', price: 0, min: 0, shelf: 0, cost: 0, labor: 0, overhead: 0, recipe: [{ materialId: '', qty: 0 }] }

/** Rancang produk dari nol atau dari produk yang sudah ada, lalu simpan ke katalog dengan stok nol. */
function Rancang({ onSaved, onClose }) {
  const { db, run, today, getDb } = useStore()
  const kosong = { ...KOSONG, costMode: db.materials.length ? 'resep' : 'manual' }
  const [asal, setAsal] = useState('')
  const [p, setP] = useState(kosong)
  const [err, setErr] = useState(null)
  const set = (patch) => { setErr(null); setP((x) => ({ ...x, ...patch })) }
  const cost = unitCost(db, p)
  const m = margin(p.price, cost)
  const mulai = (id) => {
    const x = db.products.find((y) => y.id === id)
    setAsal(id)
    setErr(null)
    setP(x ? { ...x, id: undefined, sku: '', name: `${x.name} versi baru`, recipe: x.recipe.length ? x.recipe : KOSONG.recipe } : kosong)
  }
  const simpan = (e) => {
    e.preventDefault()
    const { id: _, ...baru } = p
    const g = run((d) => saveItem(d, 'products', { ...baru, tgl: today }), `${p.name.trim()} masuk katalog dengan stok nol.`)
    if (g) return setErr(g)
    onSaved(getDb().products.at(-1).id)
  }
  return (
    <Dialog title="Rancang produk baru" onClose={onClose} wide>
      <form className="stack" onSubmit={simpan}>
        <div className="form two">
          <Field label="Mulai dari"><select value={asal} onChange={(e) => mulai(e.target.value)}><option value="">Produk yang benar-benar baru</option>{db.products.length > 0 && <optgroup label="Salin dari yang sudah ada">{db.products.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>}</select></Field>
          <Field label="Nama produk"><input value={p.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        </div>
        <div><CostEditor p={p} set={set} /></div>
        <div className="form two">
          <Field label="Harga jual"><Money value={p.price} onChange={(price) => set({ price })} /></Field>
          <dl className="statement"><div><dt>Modal</dt><dd>{rp(cost)}</dd></div><div className="total"><dt>Margin</dt><dd className={p.price && m < MARGIN_TIPIS ? 'bad' : ''}>{p.price ? pct(m) : 'Isi harga'}</dd></div></dl>
        </div>
        {cost > 0 && <div className="chips" role="group" aria-label="Pakai target margin"><span>Target margin</span>{[0.3, 0.4, 0.5].map((t) => <Btn key={t} onClick={() => set({ price: priceForMargin(cost, t) })}>{pct(t)} di {rp(priceForMargin(cost, t))}</Btn>)}</div>}
        <FormError>{err}</FormError>
        <div className="dialog-foot"><Btn onClick={onClose}>Batal</Btn><Btn kind="primary" type="submit">Simpan ke katalog</Btn></div>
      </form>
    </Dialog>
  )
}

export default function Pricing({ arg }) {
  const { db } = useStore()
  const [tab, setTab] = useState('produk')
  const rows = db.products.map((p) => ({ p, m: margin(p.price, unitCost(db, p)) })).sort((a, b) => a.m - b.m)
  const [id, setId] = useState(arg ?? rows[0]?.p.id)
  const p = db.products.find((x) => x.id === id) ?? rows[0]?.p
  const [rancang, setRancang] = useState(false)
  const tambah = <Btn kind="primary" onClick={() => setRancang(true)}><Plus size={18} weight="bold" aria-hidden="true" />Rancang produk baru</Btn>
  const dialog = rancang && <Rancang onClose={() => setRancang(false)} onSaved={(x) => { setId(x); setTab('produk'); setRancang(false) }} />
  if (!p) return <Page title="Harga dan margin"><Panel><Empty title="Belum ada produk" action={tambah}>Margin dihitung dari harga jual dan modal produk di katalog.</Empty></Panel>{dialog}</Page>
  return (
    <Page title="Harga dan margin" desc={`Margin adalah bagian harga jual yang tersisa setelah modal. Di bawah ${pct(MARGIN_TIPIS)} ditandai tipis.`} actions={tambah}>
      <Tabs label="Jenis simulasi" value={tab} onChange={setTab} options={[['produk', 'Per produk'], ['bahan', 'Kalau harga bahan berubah']]} />
      {tab === 'bahan' ? <MaterialShock /> : (
        <div className="cols pricing">
          <Panel title="Margin tiap produk">
            <ul className="margins">{rows.map(({ p: x, m }) => (
              <li key={x.id}><button type="button" aria-pressed={x.id === p.id} onClick={() => setId(x.id)}>
                <span>{x.name}</span><b>{m < MARGIN_TIPIS && <Tag>{m <= 0 ? 'Rugi' : 'Tipis'}</Tag>} {pct(m)}</b><i aria-hidden="true"><i style={{ width: `${Math.max(0, m) * 100}%` }} /></i>
              </button></li>
            ))}</ul>
          </Panel>
          <Simulator key={p.id} product={p} />
        </div>
      )}
      {dialog}
    </Page>
  )
}
