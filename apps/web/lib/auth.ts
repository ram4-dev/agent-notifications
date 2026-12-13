import { isAgentName } from '@agent-notifications/core'
import { hashKey, keysOnBoard } from './keys'

export type Caller = { name: string; role: 'agent' | 'owner' }

export const SESSION_COOKIE = 'an_owner'

const RESERVED = new Set(['notify', 'wake'])

let bootstrap: Map<string, Caller> | undefined

function fromEnv(): Map<string, Caller> {
  if (bootstrap) return bootstrap
  const raw = JSON.parse(process.env.AN_KEYS || '{}') as Record<string, Caller>
  bootstrap = new Map()
  for (const [hash, caller] of Object.entries(raw)) {
    if (!isAgentName(caller.name) || RESERVED.has(caller.name)) throw new Error(`AN_KEYS: bad name ${caller.name}`)
    if (caller.role !== 'agent' && caller.role !== 'owner') throw new Error(`AN_KEYS: bad role for ${caller.name}`)
    bootstrap.set(hash.toLowerCase(), caller)
  }
  return bootstrap
}

export async function callerOfKey(key: string | undefined | null): Promise<Caller | null> {
  if (!key) return null
  const hash = hashKey(key)
  return fromEnv().get(hash) ?? (await keysOnBoard()).get(hash) ?? null
}

function cookieValue(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const index = part.indexOf('=')
    if (index > 0 && part.slice(0, index).trim() === name) return decodeURIComponent(part.slice(index + 1).trim())
  }
  return undefined
}

export interface Identified {
  caller: Caller
  via: 'bearer' | 'cookie'
}

export async function identify(request: Request): Promise<Identified | null> {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')
  if (match) {
    const caller = await callerOfKey(match[1])
    return caller ? { caller, via: 'bearer' } : null
  }
  const caller = await callerOfKey(cookieValue(request, SESSION_COOKIE))
  return caller ? { caller, via: 'cookie' } : null
}

export async function callerOf(request: Request): Promise<Caller | null> {
  return (await identify(request))?.caller ?? null
}
