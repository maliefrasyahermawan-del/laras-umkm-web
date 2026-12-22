import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Empty, Field, FormDialog, Money, Page, Panel, Table, Tabs, WeekBars, useRange } from '../ui.jsx'
import { KATEGORI_KAS, METODE, addCash, breakEven, cashBalance, cashflow, weekly } from '../lib/laras.js'
import { num, rp, tgl } from '../lib/format.js'
import { Pelanggan } from './Bills.jsx'

function CashForm({ onClose }) {
  const { db, run, today } = useStore()
  const [arah, setArah] = useState('keluar')
  const [f, setF] = useState({ tgl: today, kategori: 'Biaya lain', jumlah: 0, ket: '', pihak: '', metode: 'Tunai' })
  const list = KATEGORI_KAS.filter((k) => k.arah === arah)
  const k = KATEGORI_KAS.find((x) => x.nama === f.kategori)
  return (
    <FormDialog title="Catat uang" submit="Simpan catatan" onClose={onClose} onSave={() => run((d) => addCash(d, f), 'Catatan kas tersimpan.')}>
      <Tabs label="Arah uang" value={arah} options={[['keluar', 'Uang keluar'], ['masuk', 'Uang masuk']]} onChange={(a) => { setArah(a); setF({ ...f, kategori: KATEGORI_KAS.find((x) => x.arah === a).nama }) }} />
      <p className="note">Penjualan dan belanja bahan dicatat di menunya sendiri supaya tidak terhitung dua kali.</p>
      <Field label="Jumlah"><Money value={f.jumlah} onChange={(jumlah) => setF({ ...f, jumlah })} /></Field>
      <Field label="Kategori" hint={k.laba === 'hpp' ? 'Sudah termasuk di modal produk, jadi mengurangi kas tetapi tidak dipotong dua kali dari laba.' : k.laba === 'bukan' ? 'Mengubah kas saja, tidak memengaruhi laba.' : undefined}>
        <select value={f.kategori} onChange={(e) => setF({ ...f, kategori: e.target.value })}>{list.map((x) => <option key={x.nama}>{x.nama}</option>)}</select>
      </Field>
      <Field label={`${arah === 'masuk' ? 'Dari' : 'Untuk'} siapa (boleh kosong)`} hint="Pilih dari pelanggan dan supplier, atau tulis nama lain."><input list="pihak" autoComplete="off" value={f.pihak} onChange={(e) => setF({ ...f, pihak: e.target.value })} /><datalist id="pihak">{[...db.customers, ...db.suppliers].map((x) => <option key={x.id} value={x.name} />)}</datalist></Field>
      <Field label="Keterangan (boleh kosong)"><input value={f.ket} onChange={(e) => setF({ ...f, ket: e.target.value })} /></Field>
      <div className="form two">
        <Field label="Tanggal"><input type="date" max={today} value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} /></Field>
        <Field label="Cara bayar"><select value={f.metode} onChange={(e) => setF({ ...f, metode: e.target.value })}>{METODE.map((m) => <option key={m}>{m}</option>)}</select></Field>
      </div>
    </FormDialog>
  )
}

const Share = ({ list, total }) => list.length ? (
  <ul className="share">{list.map(([k, v]) => <li key={k}><span>{k}</span><b>{rp(v)}</b><i style={{ width: `${(v / total) * 100}%` }} aria-hidden="true" /></li>)}</ul>
) : <p className="calm">Tidak ada catatan di periode ini.</p>

export default function Cash() {
  const { db, run, today } = useStore()
  const range = useRange('30')
  const [open, setOpen] = useState(false)
  const c = cashflow(db, range.from, range.to)
  const b = breakEven(db, today)
  const add = <Btn kind="primary" onClick={() => setOpen(true)}><Plus size={18} weight="bold" aria-hidden="true" />Catat uang</Btn>
  return (
    <Page title="Kas" desc={`Saldo tercatat ${rp(cashBalance(db))}`} actions={add}>
      {range.picker}
      <dl className="figures">
        <div><dt>Uang masuk</dt><dd>{rp(c.masuk)}</dd></div>
        <div><dt>Uang keluar</dt><dd>{rp(c.keluar)}</dd></div>
        <div><dt>{c.bersih < 0 ? 'Kas berkurang' : 'Kas bertambah'}</dt><dd className={c.bersih < 0 ? 'bad' : ''}>{rp(Math.abs(c.bersih))}</dd></div>
      </dl>
      <div className="cols even">
        <Panel title="Dari mana uang masuk"><Share list={c.perMasuk} total={c.masuk} /></Panel>
        <Panel title="Ke mana uang keluar"><Share list={c.perKeluar} total={c.keluar} /></Panel>
      </div>
      <Panel title="Uang masuk dan keluar, 8 minggu terakhir"><WeekBars title="Arus kas per minggu" data={weekly(db, today)} a={{ key: 'masuk', label: 'Masuk' }} b={{ key: 'keluar', label: 'Keluar' }} /></Panel>
      <div className="cols even">
        <Panel title="Titik impas" note="Omzet minimal sebulan agar tidak rugi, dihitung dari 30 hari terakhir.">
          {b.impas === null ? <p className="calm">Belum bisa dihitung. Perlu penjualan yang untung dalam 30 hari terakhir.</p> : (
            <>
              <p className="big">{rp(b.impas)}</p>
              <p>{b.omzet >= b.impas ? `Omzetmu ${rp(b.omzet)}, sudah ${rp(b.omzet - b.impas)} di atas titik impas.` : `Omzetmu ${rp(b.omzet)}, masih kurang ${rp(b.impas - b.omzet)} untuk menutup biaya.`}</p>
              <p className="note">Biaya tetap {rp(b.tetap)} sebulan. Dari tiap Rp1.000 penjualan, {rp(b.kontribusi * 1000)} tersisa untuk menutupnya.</p>
            </>
          )}
        </Panel>
        <Panel title="Dana cadangan" note="Berapa lama kas bisa menutup biaya tetap tanpa penjualan.">
          {b.hariBertahan === null ? <p className="calm">Catat biaya tetap seperti sewa dan gaji dulu.</p> : (
            <>
              <p className="big">{num(b.hariBertahan)} hari</p>
              <Field label="Target cadangan"><select value={db.reserveMonths} onChange={(e) => run((d) => ({ ...d, reserveMonths: Number(e.target.value) }))}>{[1, 2, 3, 6, 12].map((n) => <option key={n} value={n}>{n} bulan biaya tetap</option>)}</select></Field>
              <p>{b.kas >= b.targetCadangan ? `Target ${rp(b.targetCadangan)} sudah tercapai.` : `Target ${rp(b.targetCadangan)}, kurang ${rp(b.targetCadangan - b.kas)}.`}</p>
            </>
          )}
        </Panel>
      </div>
      <Panel title="Buku kas" note="Semua uang yang berpindah pada periode ini.">
        <Table caption="Buku kas" rows={[...c.rows].reverse().sort((x, y) => y.tgl.localeCompare(x.tgl))} rowKey={(p) => p.id}
          empty={<Empty title="Belum ada uang yang berpindah" action={add}>Pilih periode lain atau catat uang masuk dan keluar.</Empty>}
          cols={[
            { label: 'Keterangan', main: true, cell: (p) => p.ket },
            { label: 'Dari atau untuk', cell: (p) => { const nama = p.pihak ?? db.sales.find((s) => s.id === p.ref)?.customer ?? db.purchases.find((x) => x.id === p.ref)?.supplier; return nama ? <Pelanggan nama={nama} /> : p.jenis === 'jual' ? 'Pembeli umum' : '-' } },
            { label: 'Tanggal', cell: (p) => tgl(p.tgl) },
            { label: 'Jenis', cell: (p) => p.ref ? <a className="link" href={`#/${p.jenis}/${p.ref}`}>{p.jenis === 'jual' ? 'Penjualan' : 'Pembelian'} {p.ref}</a> : p.kategori ?? 'Pembatalan nota' },
            { label: 'Cara', cell: (p) => p.metode },
            { label: 'Jumlah', num: true, cell: (p) => <span className={p.arah === 'masuk' ? 'in' : ''}>{p.arah === 'masuk' ? '+' : '-'}{rp(p.jumlah)}</span> },
          ]} />
      </Panel>
      {open && <CashForm onClose={() => setOpen(false)} />}
    </Page>
  )
}
