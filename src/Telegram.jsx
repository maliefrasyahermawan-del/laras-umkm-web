import { useEffect, useRef, useState } from 'react'
import { TelegramLogo } from '@phosphor-icons/react'
import { Btn, Field, FormError, Panel, Tag } from './ui.jsx'
import { botKu, cariChat, cekBot, kirimTelegram, kodeBaru, pesanMasuk, simpanBot, tautanBot } from './lib/telegram.js'

/** Tautan berkode untuk ditekan penerima. Selama tampil, LARAS menunggu Start-nya. */
export function Hubungkan({ bot, kode, untuk, onChat }) {
  const [err, setErr] = useState(null)
  const [salin, setSalin] = useState(false)
  const [ada, setAda] = useState([])
  const link = tautanBot(bot, kode)
  useEffect(() => {
    let t, batal = false
    const cek = async () => {
      try { const c = await cariChat(bot, kode); if (batal) return; setErr(null); if (c) return onChat(c); if (!untuk && bot.token) { const m = await pesanMasuk(bot); if (!batal) setAda([...new Map(m.map((x) => [x.chat, { id: x.chat, nama: x.nama, lihat: x.id }])).values()].slice(-3)) } } catch (e) { if (batal) return; setErr(e.message) }
      t = setTimeout(cek, 3000)
    }
    cek()
    return () => { batal = true; clearTimeout(t) }
  }, [bot.token, bot.server, kode])
  return (
    <div className="info">
      {ada.length > 0 && <><p>Sudah ada yang menekan Start. Pilih kalau ini kamu.</p><div className="actions">{ada.map((c) => <Btn key={c.id} kind="primary" onClick={() => onChat(c)}>Ini aku, {c.nama}</Btn>)}</div></>}
      <p>{untuk ? `Kirim tautan ini ke ${untuk}, lalu minta tekan Start. Cukup sekali.` : `Buka bot ini di Telegram-mu lalu tekan Start.`}</p>
      <p><a className="link" href={link} target="_blank" rel="noreferrer">{link}</a></p>
      {!untuk && <p>Chat-nya sudah terbuka? Kirim <b>/start {kode}</b> di sana.</p>}
      <div className="actions"><Btn onClick={async () => { try { await navigator.clipboard.writeText(untuk ? link : `/start ${kode}`); setSalin(true) } catch { setErr('Browser tidak mengizinkan menyalin otomatis. Salin manual.') } }}>{salin ? 'Tersalin' : untuk ? 'Salin tautan' : 'Salin perintahnya'}</Btn><span role="status">Menunggu Start</span></div>
      <FormError>{err}</FormError>
    </div>
  )
}

const SAPA = 'Bot LARAS sudah tersambung. Tagihan dan balasan asisten akan dikirim lewat sini.'
/** Pengaturan bot milik usaha. */
export function BotTelegram({ langsung }) {
  const kolom = useRef(null)
  useEffect(() => {
    if (!langsung) return
    // Ditunda karena App menggulung ke atas setiap pindah halaman.
    const t = setTimeout(() => { kolom.current?.scrollIntoView({ block: 'center' }); kolom.current?.focus({ preventScroll: true }) }, 100)
    return () => clearTimeout(t)
  }, [])
  const [bot, setBot] = useState(botKu)
  const [token, setToken] = useState('')
  const [kode, setKode] = useState(kodeBaru)
  const [msg, setMsg] = useState(null)
  const [sibuk, setSibuk] = useState(false)
  const simpan = (b) => { simpanBot(b); setBot(b) }
  const coba = async (f, ok) => { setSibuk(true); setMsg(null); try { await f(); setMsg({ text: ok }) } catch (e) { setMsg({ bad: true, text: e.message }) } setSibuk(false) }
  return (
    <Panel className="telegram" title="Bot Telegram" note="Untuk mengirim tagihan ke pelanggan langsung dari LARAS.">
      {bot ? <>
        <ul className="needs"><li><span>@{bot.username}<small>{bot.chat ? `Pesan uji dikirim ke ${bot.chat.nama}` : 'Belum tahu Telegram-mu yang mana'}</small></span><Tag>Terhubung</Tag>
          {!bot.server && <button type="button" className="link" onClick={() => { simpan(null); setBot(botKu()); setMsg(null) }}>Lepas bot</button>}</li></ul>
        {bot.chat
          ? <div className="actions gap-top"><Btn kind="primary" disabled={sibuk} onClick={() => coba(() => kirimTelegram(bot, bot.chat, SAPA), 'Pesan uji terkirim. Cek Telegram-mu.')}><TelegramLogo size={18} aria-hidden="true" />Kirim pesan uji</Btn>
              <Btn onClick={() => { setKode(kodeBaru()); simpan({ ...bot, chat: undefined }) }}>Ganti penerima uji</Btn></div>
          : <Hubungkan bot={bot} kode={kode} onChat={(chat) => { simpan({ ...bot, chat }); coba(() => kirimTelegram(bot, chat, SAPA), `Terhubung dengan ${chat.nama}. Pesan uji sudah dikirim ke Telegram-mu.`) }} />}
      </> : <form onSubmit={(e) => { e.preventDefault(); coba(async () => { simpan(await cekBot(token)); setToken('') }, 'Bot tersambung.') }}>
        <Field label="Token bot" hint="Didapat dari BotFather di Telegram."><input ref={kolom} type="password" autoComplete="off" spellCheck="false" value={token} onChange={(e) => setToken(e.target.value)} /></Field>
        <div className="actions gap-top"><Btn kind="primary" type="submit" disabled={sibuk}>{sibuk ? 'Mencoba sambungan' : 'Hubungkan bot'}</Btn><a className="link" href="https://t.me/BotFather" target="_blank" rel="noreferrer">Buat bot di BotFather</a></div>
      </form>}
      <div role="status">{msg && <p className={msg.bad ? 'form-error' : 'info'}>{msg.text}</p>}</div>
      {!bot?.server && <p className="note gap-top">Token disimpan di browser ini saja, tidak ikut di cadangan, dan tidak melewati server LARAS.</p>}
    </Panel>
  )
}
