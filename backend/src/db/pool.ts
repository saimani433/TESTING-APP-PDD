import 'dotenv/config'
import dns from 'node:dns'
import pg, { type QueryResultRow } from 'pg'

try {
  dns.setServers(['8.8.8.8', '1.1.1.1'])
} catch {}

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('neon.tech') ? { rejectUnauthorized: false } : undefined,
})

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]) {
  const result = await pool.query<T>(text, params)
  return result
}
