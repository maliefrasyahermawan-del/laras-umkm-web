/** Buat tabel di database pada DATABASE_URL. Aman dijalankan berulang: node --env-file=.env server/setup.js */
import { readFileSync } from 'node:fs'
import pg from 'pg'

const c = new pg.Client({ connectionString: process.env.DATABASE_URL })
await c.connect()
await c.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
await c.end()
console.log('Tabel siap.')
