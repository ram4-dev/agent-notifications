import { createHash, randomBytes } from 'node:crypto'

const [name, role = 'agent'] = process.argv.slice(2)
if (!/^[a-z][a-z0-9-]{0,31}$/.test(name ?? '')) {
  console.error('usage: node scripts/new-key.mjs <name: a-z, 0-9, -> [agent|owner]')
  process.exit(1)
}
const key = `an_${randomBytes(24).toString('base64url')}`
const hash = createHash('sha256').update(key).digest('hex')
console.error('Add this entry to AN_KEYS (it holds only the hash):')
console.error(JSON.stringify({ [hash]: { name, role } }))
console.error('The key, for the agent (shown once):')
console.log(key)
