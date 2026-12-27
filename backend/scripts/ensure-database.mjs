import { execSync } from 'node:child_process'
import { Client } from 'pg'

/** Creates the database of `url` if missing and applies the migrations to it. */
export async function ensureDatabase(url) {
  const adminUrl = new URL(url)
  const name = decodeURIComponent(adminUrl.pathname.slice(1))
  adminUrl.pathname = '/postgres'

  const client = new Client({ connectionString: adminUrl.toString() })
  await client.connect()
  try {
    await client.query(`CREATE DATABASE "${name}"`)
    console.log(`✓ created database "${name}"`)
  } catch (err) {
    if (err.code !== '42P04') throw err
    console.log(`✓ database "${name}" already exists`)
  } finally {
    await client.end()
  }

  execSync('node node_modules/.bin/prisma migrate deploy', { stdio: 'inherit', env: process.env })
}
