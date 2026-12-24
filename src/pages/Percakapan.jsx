import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, HandCoins, PaperPlaneRight, Sparkle, Storefront, Tag as TagIkon, TelegramLogo } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { BotIkon, Btn, Empty, FormError, Page, Panel, Tag } from '../ui.jsx'
import { Hubungkan } from '../Telegram.jsx'
import { balasLokal, bacaAgen, catatChat, contohPesan, perintahAgen, riwayatAgen, setujuiPesanan, tawaran } from '../lib/agen.js'
import { daftarAi, tanyaAi } from '../lib/scan.js'
import { botKu, kirimTelegram, kodeBaru, pesanMasuk } from '../lib/telegram.js'
import { openBills, profilPelanggan } from '../lib/laras.js'
import { num, rp, tgl } from '../lib/format.js'
import { Remind } from './Bills.jsx'
import { TabPelanggan } from './Customers.jsx'

const jam = (at) => new Date(at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
const inisial = (n) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
const Wajah = ({ nama }) => <span className="wajah" data-inisial={inisial(nama)} aria-hidden="true" />

export default function Percakapan({ id }) {
  const { db, today, run, getDb, demo } = useStore()
  const [bot] = useState(botKu)
  const [cfg] = useState(() => daftarAi()[0])
  const [text, setText] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [err, setErr] = useState(null)
  const [tagih, setTagih] = useState(null)
  const isi = useRef(null)
  const akhir = (c) => c.chat?.at(-1)?.at ?? 0
  const list = db.customers.map((c) => ({ ...c, sisa: profilPelanggan(db, c, today).sisa })).sort((a, b) => akhir(b) - akhir(a) || b.sisa - a.sisa)
  const c = db.customers.find((x) => x.id === id) ?? list[0]
  // Pelanggan di demo hanya contoh, jadi balasannya dikirim ke Telegram pemilik.
  const tujuan = (x) => (demo ? bot?.chat : bot && x.telegram)
  // Sebelum tersambung ke orang sungguhan, membalas otomatis aman karena tidak ada yang terkirim.
  const otomatis = (x) => x.agen ?? (!!demo || !x.telegram)
  const cari = (cid) => getDb().customers.find((x) => x.id === cid)

  const keluar = async (cid, p) => {
    const ke = tujuan(cari(cid))
    let kirim
    if (ke) try { await kirimTelegram(bot, ke, p.teks); kirim = 'telegram' } catch (e) { kirim = 'gagal'; setErr(e.message) }
    if (cari(cid)) run((d) => catatChat(d, cid, { ...p, kirim }))
  }
  /** Asisten membaca percakapan lalu menyusun balasan. Bila AI gagal, hitungan LARAS yang menjawab. */
  const susun = async (cid) => {
    const d = getDb(), x = cari(cid)
    const lokal = balasLokal(d, x, x.chat.findLast((m) => m.dari === 'pelanggan').teks, today)
    if (!cfg) return lokal
    try {
      const r = bacaAgen(d, today, await tanyaAi(cfg, [{ role: 'system', content: perintahAgen(d, x, today) }, ...riwayatAgen(x.chat)]))
      return { ...r, pesanan: r.pesanan ?? (r.pemilik ? null : lokal.pesanan), model: cfg.model }
    } catch (e) { setErr(`${e.message} Balasan ini disusun hitungan LARAS.`); return lokal }
  }
  const jawab = async (cid) => { setSibuk(true); setErr(null); try { await keluar(cid, { dari: 'agen', ...(await susun(cid)) }) } finally { setSibuk(false) } }
  const masuk = async (cid, p, patch) => { run((d) => catatChat(d, cid, { dari: 'pelanggan', ...p }, patch)); if (otomatis(cari(cid))) await jawab(cid) }

  const kini = useRef(null)
  kini.current = async (batal) => {
    for (const m of await pesanMasuk(bot, demo ? [bot.chat] : getDb().customers.flatMap((y) => y.telegram ?? []))) {
      if (batal()) return
      const x = demo ? (m.chat === bot.chat?.id && m.at >= demo.id ? cari(c.id) : null) : getDb().customers.find((y) => y.telegram?.id === m.chat)
      if (!x || m.id <= (x.tgLihat ?? x.telegram?.lihat ?? 0) || m.teks.startsWith('/start')) continue
      await masuk(x.id, { teks: m.teks || 'Mengirim foto atau berkas. Buka Telegram untuk melihatnya.' }, { tgLihat: m.id })
    }
  }
  const dengar = !!bot && (demo ? !!bot.chat : db.customers.some((x) => x.telegram))
  useEffect(() => {
    // shortcut: pesan dibaca selama halaman ini terbuka di satu tab, pindah ke webhook di server bila harus aktif 24 jam.
    if (!dengar) return
    let t, batal = false
    const putar = async () => { try { await kini.current(() => batal) } catch (e) { if (!batal) setErr(e.message) } if (!batal) t = setTimeout(putar, 3000) }
    putar()
    return () => { batal = true; clearTimeout(t) }
  }, [dengar])
  useEffect(() => { if (isi.current) isi.current.scrollTop = isi.current.scrollHeight }, [c?.chat?.length, sibuk])

  if (!c) return <Page title="Pelanggan" actions={<TabPelanggan aktif="chat" />}><Panel><Empty title="Belum ada pelanggan" action={<Btn kind="primary" href="#/pelanggan">Buka daftar pelanggan</Btn>}>Tambahkan pelanggan dulu, lalu percakapannya muncul di sini.</Empty></Panel></Page>
  const chat = c.chat ?? []
  const sisa = list.find((x) => x.id === c.id).sisa
  const ubah = (patch) => run((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, ...patch } : x)) }))
  const kirim = async (e) => { e.preventDefault(); const teks = text.trim(); if (!teks || sibuk) return; setText(''); setErr(null); await keluar(c.id, { dari: 'toko', teks }) }
  const setuju = async (m) => {
    setErr(null)
    const e = run((d) => setujuiPesanan(d, c, m, today), 'Nota dibuat. Stok dan piutang sudah diperbarui.')
    if (e) return setErr(e)
    const s = getDb().sales.at(-1)
    await keluar(c.id, { dari: 'agen', teks: `Pesanannya sudah disetujui. Nota ${s.id}, total ${rp(s.total)}, dibayar paling lambat ${tgl(s.due)}. Terima kasih.` })
  }
  const bill = openBills(db, today).find((b) => b.kind === 'piutang' && b.doc.customer.toLowerCase() === c.name.toLowerCase())

  return (
    <Page title="Pelanggan" desc="Asisten Laras membalas soal stok, harga, dan tagihan. Pesanan menunggu persetujuanmu." actions={<TabPelanggan aktif="chat" />}>
      <div className={`inbox ${id ? 'terbuka' : ''}`}>
        <nav className="inbox-daftar" aria-label="Percakapan pelanggan">{list.map((x) => {
          const m = x.chat?.at(-1)
          return <a key={x.id} href={`#/pelanggan/chat/${x.id}`} aria-current={x.id === c.id ? 'true' : undefined}><Wajah nama={x.name} /><span><b>{x.name}</b><small>{m ? `${m.dari === 'pelanggan' ? '' : 'Kamu: '}${m.teks}` : x.sisa ? `Belum dibayar ${rp(x.sisa)}` : 'Belum ada percakapan'}</small></span>{m && <time>{jam(m.at)}</time>}</a>
        })}</nav>
        <section className="inbox-chat" aria-label={`Percakapan dengan ${c.name}`}>
          <header>
            <a className="icon-btn kembali" href="#/pelanggan/chat" aria-label="Kembali ke daftar"><ArrowLeft size={20} /></a>
            <Wajah nama={c.name} />
            <div><h2><a href={`#/pelanggan/${c.id}`}>{c.name}</a></h2><small>{sisa ? `Belum dibayar ${rp(sisa)}` : 'Tidak ada tagihan'}</small></div>
            <Tag>{tujuan(c) ? (demo ? 'Telegram-mu' : 'Telegram') : 'Contoh'}</Tag>
            <label className="check"><input type="checkbox" checked={otomatis(c)} onChange={(e) => ubah({ agen: e.target.checked })} />Balas otomatis</label>
          </header>
          <div className="inbox-isi" ref={isi} role="log" aria-label="Isi percakapan" aria-busy={sibuk} tabIndex={0}>
            {!chat.length && <div className="sapa"><span className="bot besar"><BotIkon size={44} weight="fill" aria-hidden="true" /></span><h2>Asisten Laras siap membalas {c.name}</h2><p>{tujuan(c) ? 'Tawarkan barang, kirim tagihan, atau tunggu pesannya masuk.' : 'Belum tersambung ke Telegram. Pakai pesan contoh di bawah untuk mencobanya.'}</p></div>}
            {chat.map((m) => (
              <div key={m.id} className={`gelembung ${m.dari}`}>
                {m.dari !== 'pelanggan' && <small className="dari">{m.dari === 'agen' ? <><BotIkon size={16} aria-hidden="true" />Asisten Laras{m.model && `, ${m.model}`}</> : <><Storefront size={16} aria-hidden="true" />{db.usaha.name}</>}</small>}
                <p>{m.teks}</p>
                {m.pesanan && <div className="usulan"><b>Pesanan disiapkan</b><ul>{m.pesanan.map((i) => <li key={i.productId}><span>{num(i.qty)} {i.name}</span><b>{rp(i.qty * i.price)}</b></li>)}</ul>{m.nota ? <a className="link" href={`#/jual/${m.nota}`}>Lihat nota {m.nota}</a> : <Btn kind="primary" disabled={sibuk} onClick={() => setuju(m)}>Setujui dan buat nota</Btn>}</div>}
                {m.pemilik && <p className="perlu">Perlu kamu jawab sendiri.</p>}
                <small className="jam">{jam(m.at)}{m.uji ? ', pesan contoh' : m.kirim === 'telegram' ? ', terkirim lewat Telegram' : m.kirim === 'gagal' ? ', gagal terkirim' : m.dari !== 'pelanggan' ? ', tidak dikirim' : ''}</small>
              </div>
            ))}
            {sibuk && <div className="gelembung agen"><span className="mikir"><i /><i /><i /> Memeriksa stok dan tagihan</span></div>}
          </div>
          <div className="inbox-kaki">
            <FormError>{err}</FormError>
            {(!tujuan(c) || demo) && <div className="contoh" role="group" aria-label="Coba sebagai pelanggan"><span>Coba sebagai pelanggan</span>{contohPesan(db, today).map((s) => <button key={s} type="button" disabled={sibuk} onClick={() => masuk(c.id, { teks: s, uji: true })}>{s}</button>)}</div>}
            {!demo && bot && !c.telegram && (c.kodeTelegram ? <Hubungkan bot={bot} kode={c.kodeTelegram} untuk={c.name} onChat={(telegram) => ubah({ telegram, kodeTelegram: undefined })} /> : <Btn onClick={() => ubah({ kodeTelegram: kodeBaru() })}><TelegramLogo size={18} aria-hidden="true" />Hubungkan Telegram {c.name}</Btn>)}
            {!demo && !bot && <p className="note">Untuk membalas pelanggan sungguhan, <a className="link" href="#/pengaturan/telegram">pasang bot Telegram</a>.</p>}
            <div className="actions">
              {chat.at(-1)?.dari === 'pelanggan' && !otomatis(c) && <Btn disabled={sibuk} onClick={async () => { setSibuk(true); const r = await susun(c.id); setText(r.teks); setSibuk(false) }}><Sparkle size={18} aria-hidden="true" />Siapkan balasan</Btn>}
              <Btn disabled={sibuk} onClick={() => { const s = tawaran(db, c, today); if (s) setText(s); else setErr('Belum ada barang berstok untuk ditawarkan.') }}><TagIkon size={18} aria-hidden="true" />Tawarkan barang</Btn>
              {bill && <Btn disabled={sibuk} onClick={() => setTagih(bill)}><HandCoins size={18} aria-hidden="true" />Kirim tagihan</Btn>}
            </div>
            <form onSubmit={kirim}><textarea rows="1" aria-label={`Tulis pesan untuk ${c.name}`} placeholder="Tulis pesan" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) kirim(e) }} /><Btn kind="primary" type="submit" aria-label="Kirim pesan" disabled={!text.trim() || sibuk}><PaperPlaneRight size={20} weight="fill" aria-hidden="true" /></Btn></form>
            <p className="note">{cfg ? `Percakapan, tagihan pelanggan ini, dan katalogmu dikirim ke ${cfg.model}. Modal dan kas tidak ikut.` : 'Dijawab hitungan LARAS. Pasang model AI di Pengaturan supaya jawabannya lebih luwes.'} {dengar && 'Pesan masuk dibaca selama halaman ini terbuka.'}</p>
          </div>
        </section>
      </div>
      {tagih && <Remind bill={tagih} onClose={() => setTagih(null)} />}
    </Page>
  )
}
