import { createHash } from 'node:crypto'
import { isAgentName } from '@agent-notifications/core'

export type Caller = { name: string; role: 'agent' | 'owner' }

const RESERVED = new Set(['notify', 'wake'])

let keys: Map<string, Caller> | undefined

function load(): Map<string, Caller> {
  if (keys) return keys
  const raw = JSON.parse(process.env.AN_KEYS || '{}') as Record<string, Caller>
  keys = new Map()
  for (const [hash, caller] of Object.entries(raw)) {
    if (!isAgentName(caller.name) || RESERVED.has(caller.name)) throw new Error(`AN_KEYS: bad name ${caller.name}`)
    if (caller.role !== 'agent' && caller.role !== 'owner') throw new Error(`AN_KEYS: bad role for ${caller.name}`)
    keys.set(hash.toLowerCase(), caller)
  }
  return keys
}

export function callerOfKey(key: string | undefined | null): Caller | null {
  if (!key) return null
  return load().get(createHash('sha256').update(key).digest('hex')) ?? null
}

export function callerOf(request: Request): Caller | null {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')
  return match ? callerOfKey(match[1]) : null
}
