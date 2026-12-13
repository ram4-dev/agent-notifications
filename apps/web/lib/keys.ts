import { createHash, randomBytes } from 'node:crypto'
import { isAgentName } from '@agent-notifications/core'
import { CHANNEL } from './constants'
import { deleteRecord, listRecords, saveRecord } from './records'
import type { Caller } from './auth'

export const KEYS_CHANNEL = CHANNEL.replace(/\/[^/]+$/, '/keys')

export interface StoredKey {
  hash: string
  name: string
  role: 'agent' | 'owner'
}

export interface KeyInfo {
  id: string
  name: string
  role: 'agent' | 'owner'
  createdAt: string
}

const CACHE_MS = 30_000
let cache: { at: number; byHash: Map<string, Caller> } | undefined

export function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

export async function storedKeys(): Promise<Array<{ id: string; key: StoredKey }>> {
  const records = await listRecords<StoredKey>(KEYS_CHANNEL, { an: 'key' })
  return records
    .filter((r) => typeof r.value?.hash === 'string' && isAgentName(r.value.name))
    .map((r) => ({ id: r.id, key: r.value }))
}

export async function keysOnBoard(): Promise<Map<string, Caller>> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.byHash
  const byHash = new Map<string, Caller>()
  for (const { key } of await storedKeys()) byHash.set(key.hash.toLowerCase(), { name: key.name, role: key.role })
  cache = { at: Date.now(), byHash }
  return byHash
}

export function forgetKeys(): void {
  cache = undefined
}

export async function listKeys(): Promise<KeyInfo[]> {
  return (await storedKeys())
    .map(({ id, key }) => ({ id, name: key.name, role: key.role, createdAt: '' }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function createKey(name: string, role: Caller['role']): Promise<{ key: string; info: KeyInfo }> {
  if (!isAgentName(name)) throw new Error('el nombre va en minúsculas, números y guiones, hasta 32 caracteres')
  const existing = await listKeys()
  if (existing.some((k) => k.name === name)) throw new Error(`ya existe una clave para ${name}`)
  const key = `an_${randomBytes(24).toString('base64url')}`
  const hash = hashKey(key)
  const id = await saveRecord(KEYS_CHANNEL, { hash, name, role }, { an: 'key', name, role })
  forgetKeys()
  return { key, info: { id, name, role, createdAt: new Date().toISOString() } }
}

export async function revokeKey(id: string): Promise<void> {
  await deleteRecord(id)
  forgetKeys()
}
