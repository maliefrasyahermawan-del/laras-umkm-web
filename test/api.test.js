// Menguji akun dan penghubung AI terhadap PostgreSQL di .env. Dilewati bila .env tidak ada. Akun uji dihapus setelah selesai.
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { existsSync } from 'node:fs'
import pg from 'pg'
import { emptyDb } from '../src/lib/laras.js'

const ada = existsSync('.env')
if (ada) process.loadEnvFile('.env')

test('akun, penyimpanan, dan penghubung AI', { skip: !ada && 'butuh .env' }, async (t) => {
  const { handle } = await import('../server/app.js')
  const s = http.createServer(handle).listen(0, '127.0.0.1')
  await new Promise((r) => s.once('listening', r))
  const B = `http://127.0.0.1:${s.address().port}`
  const email = `uji-${crypto.randomUUID()}@contoh.test`
  const asli = globalThis.fetch
  const kirim = async (method, path, body, { cookie, origin = B } = {}) => {
    const r = await asli(`${B}/api/${path}`, { method, headers: { ...(origin && { origin }), ...(cookie && { cookie }) }, body: body && JSON.stringify(body) })
    return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0], set: r.headers.get('set-cookie'), ...(await r.json()) }
  }
  const data = { ...emptyDb(), usaha: { name: 'Uji', location: '', category: '', bentuk: 'perorangan' } }
  const akun = { name: 'Uji', email, sandi: 'sandi-uji-1', data }
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await c.connect()
  t.after(async () => { globalThis.fetch = asli; await c.query('delete from users where email = $1', [email]); await c.end(); s.close(); setTimeout(() => process.exit(), 100).unref() })

  assert.equal((await kirim('POST', 'register', { ...akun, sandi: 'pendek' })).status, 400)
  assert.equal((await kirim('POST', 'register', { ...akun, data: { v: 1 } })).status, 400)
  assert.equal((await kirim('POST', 'register', akun, { origin: 'https://jahat.test' })).status, 403)
  assert.equal((await kirim('POST', 'register', akun, { origin: null })).status, 403)
  const d = await kirim('POST', 'register', akun)
  assert.equal(d.status, 200)
  assert.match(d.set, /HttpOnly; SameSite=Lax/)
  assert.equal((await kirim('POST', 'register', { ...akun, email: email.toUpperCase() })).status, 409)
  const row = (await c.query('select pass from users where email = $1', [email])).rows[0]
  assert.ok(!row.pass.includes(akun.sandi))

  // Simpan, lalu versi lama ditolak supaya perangkat lain tidak tertimpa.
  assert.equal((await kirim('PUT', 'data', { data: { ...data, reserveMonths: 5 }, rev: 1 }, d)).rev, 2)
  assert.equal((await kirim('PUT', 'data', { data, rev: 1 }, d)).status, 409)
  assert.equal((await kirim('PUT', 'data', { data, rev: 2 })).status, 401)
  assert.equal((await kirim('GET', 'me', null, d)).data.reserveMonths, 5)
  await kirim('POST', 'logout', {}, d)
  assert.equal((await kirim('GET', 'me', null, d)).user, null)

  const l = await kirim('POST', 'login', { email, sandi: akun.sandi })
  assert.equal(l.data.reserveMonths, 5)
  for (let i = 0; i < 5; i++) assert.equal((await kirim('POST', 'login', { email, sandi: 'salah-terus' })).status, 401)
  assert.equal((await kirim('POST', 'login', { email, sandi: akun.sandi })).status, 429)

  // Penyedia AI diganti tiruan. Kunci hanya sampai ke penyedia yang dipilih.
  let minta
  globalThis.fetch = async (url, o) => { minta = { url, ...o }; return url.includes('salah') ? null : Response.json(o.method === 'GET' ? { data: [{ id: 'deepseek-v4.1-flash' }] } : o.headers.Authorization.includes('ditolak') ? { error: { message: 'bad key' } } : { choices: [{ message: { content: 'siap' } }] }, { status: o.headers.Authorization.includes('ditolak') ? 401 : 200 }) }
  const ai = { provider: 'opendesign', key: 'kunci-tiruan-saja', model: 'deepseek-v4.1-flash', effort: 'low', messages: [] }
  assert.equal((await kirim('POST', 'ai', ai)).text, 'siap')
  assert.equal(minta.url, 'https://amr-link.open-design.ai/v1/chat/completions')
  assert.equal(JSON.parse(minta.body).reasoning_effort, 'low')
  assert.deepEqual((await kirim('POST', 'ai', { ...ai, daftar: true })).model, ['deepseek-v4.1-flash'])
  assert.match((await kirim('POST', 'ai', { ...ai, key: 'kunci-ditolak' })).error, /menolak API key/)
  assert.equal((await kirim('POST', 'ai', { ...ai, provider: '__proto__' })).status, 400)

  // Jawaban mengalir diteruskan apa adanya, galatnya tetap berbentuk JSON.
  const alir = 'data: {"choices":[{"delta":{"content":"ha"}}]}\n\ndata: [DONE]\n\n'
  globalThis.fetch = async (url, o) => { minta = o; return new Response(alir, { headers: { 'content-type': 'text/event-stream' } }) }
  const m = await asli(`${B}/api/ai`, { method: 'POST', headers: { origin: B }, body: JSON.stringify({ ...ai, stream: true }) })
  assert.match(m.headers.get('content-type'), /event-stream/)
  assert.equal(await m.text(), alir)
  assert.equal(JSON.parse(minta.body).stream, true)
  globalThis.fetch = async () => Response.json({ error: { message: 'saldo habis' } }, { status: 402 })
  assert.match((await kirim('POST', 'ai', { ...ai, stream: true })).error, /saldo habis/)
})
