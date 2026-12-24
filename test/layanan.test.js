// Menguji AI dan bot bawaan server: kuncinya tidak pernah keluar, dan hanya chat yang terhubung yang bisa dipakai. Tanpa database.
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { handle } from '../server/app.js'

test('AI dan bot bawaan: kunci tetap di server, pemakaian dibatasi, chat orang lain tertutup', async (t) => {
  const lama = { ...process.env }, asli = globalThis.fetch
  delete process.env.DATABASE_URL
  delete process.env.LARAS_AI_MODEL
  Object.assign(process.env, { LARAS_AI_KEY: 'kunci-server-rahasia', LARAS_AI_HARIAN: '3', LARAS_BOT_TOKEN: '123456:token-server-rahasia' })
  const s = http.createServer(handle).listen(0, '127.0.0.1')
  await new Promise((r) => s.once('listening', r))
  t.after(() => { globalThis.fetch = asli; process.env = lama; s.close() })
  const B = `http://127.0.0.1:${s.address().port}`
  const semua = []
  const kirim = async (method, path, body, origin = B) => {
    const r = await asli(`${B}/api/${path}`, { method, headers: { origin }, body: body && JSON.stringify(body) })
    const teks = await r.text()
    semua.push(teks)
    return { status: r.status, ...JSON.parse(teks) }
  }
  const kode = 'a'.repeat(32)
  let minta, gagal = false
  const chat = (id, text) => ({ message: { message_id: id, date: 1, text, chat: { id, type: 'private', first_name: `Orang ${id}` } } })
  globalThis.fetch = async (url, o) => {
    minta = { url, ...o }
    if (url.endsWith('/models')) return Response.json({ data: ['gpt-6-luna', 'z-ai/glm-5.3-flash', 'muse-ember-1.1', 'deepseek-v4.1-flash', 'model-mahal'].map((id) => ({ id })) })
    if (gagal) return Response.json({ error: { message: 'kunci-server-rahasia ditolak' } }, { status: 401 })
    if (!url.includes('telegram')) return Response.json({ choices: [{ message: { content: 'siap' } }] })
    return Response.json({ ok: true, result: url.endsWith('getMe') ? { username: 'UjiBot' } : url.endsWith('getUpdates') ? [chat(1, `/start ${kode}`), chat(2, 'rahasia orang lain')] : {} })
  }

  assert.deepEqual((await kirim('GET', 'me')).bawaan, { ai: { model: ['deepseek-v4.1-flash', 'muse-ember-1.1', 'z-ai/glm-5.3-flash'], nama: 'Open Design' }, bot: 'UjiBot' })
  const ai = { provider: 'laras', key: 'kunci-lain', model: 'model-mahal', effort: 'high', messages: [{ role: 'user', content: 'halo' }] }
  assert.equal((await kirim('POST', 'ai', ai)).text, 'siap')
  assert.equal(minta.headers.Authorization, 'Bearer kunci-server-rahasia')
  assert.deepEqual([JSON.parse(minta.body).model, JSON.parse(minta.body).reasoning_effort, JSON.parse(minta.body).max_tokens], ['deepseek-v4.1-flash', 'low', 6000])
  // Yang ditolak karena bentuknya tidak memakan jatah.
  for (const messages of [[], [{ role: 'user', content: 'x'.repeat(60_001) }], [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'https://contoh.test/a.png' } }] }]]) assert.equal((await kirim('POST', 'ai', { ...ai, messages })).status, 400)
  assert.equal((await kirim('POST', 'ai', { ...ai, daftar: true })).status, 400)
  assert.equal((await kirim('POST', 'ai', ai, 'https://jahat.test')).status, 403)
  gagal = true
  assert.match((await kirim('POST', 'ai', ai)).error, /sedang tidak tersedia/)
  gagal = false
  assert.equal((await kirim('POST', 'ai', { ...ai, model: 'z-ai/glm-5.3-flash' })).status, 200)
  assert.equal(JSON.parse(minta.body).model, 'z-ai/glm-5.3-flash')
  assert.equal((await kirim('POST', 'ai', ai)).status, 429)

  assert.equal((await kirim('POST', 'telegram', { aksi: 'cari', kode: '' })).status, 400)
  assert.equal((await kirim('POST', 'telegram', { aksi: 'cari', kode: 'b'.repeat(32) })).chat, null)
  const { chat: c } = await kirim('POST', 'telegram', { aksi: 'cari', kode })
  assert.equal(c.id, 1)
  assert.equal((await kirim('POST', 'telegram', { aksi: 'kirim', chat: c, teks: 'Halo' })).status, 200)
  assert.equal((await kirim('POST', 'telegram', { aksi: 'kirim', chat: { ...c, id: 2 }, teks: 'Halo' })).status, 403)
  assert.deepEqual((await kirim('POST', 'telegram', { aksi: 'pesan', chats: [c, { id: 2, izin: c.izin }, null] })).pesan.map((m) => m.chat), [1])
  assert.ok(!semua.join().includes('rahasia'))
})
