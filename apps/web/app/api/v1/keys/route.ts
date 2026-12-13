import { createKey, listKeys, revokeKey } from '@/lib/keys'
import { identify, type Caller } from '@/lib/auth'
import { AskError } from '@/lib/asks'
import { ValidationError } from '@agent-notifications/core'
import { body, json } from '@/lib/http'

async function owner(request: Request): Promise<Caller> {
  const who = await identify(request)
  if (!who) throw new AskError('missing or unknown API key', 401)
  if (who.caller.role !== 'owner') throw new AskError('only the owner manages keys', 403)
  if (who.via === 'cookie') {
    const origin = request.headers.get('origin')
    const site = request.headers.get('sec-fetch-site')
    const host = request.headers.get('host')
    const sameOrigin = origin ? Boolean(host) && safeHost(origin) === host : !site || site === 'same-origin' || site === 'none'
    if (!sameOrigin) throw new AskError('cross-origin request refused', 403)
  }
  return who.caller
}

function safeHost(origin: string): string | undefined {
  try {
    return new URL(origin).host
  } catch {
    return undefined
  }
}

function fail(error: unknown): Response {
  if (error instanceof AskError) return json({ error: error.message }, error.status)
  if (error instanceof ValidationError) return json({ error: error.message }, 400)
  if (error instanceof Error && /ya existe|nombre va/.test(error.message)) return json({ error: error.message }, 400)
  console.error(error)
  return json({ error: 'internal error' }, 500)
}

export async function GET(request: Request): Promise<Response> {
  try {
    await owner(request)
    return json({ keys: await listKeys() })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    await owner(request)
    const input = (await body(request)) as { name?: unknown; role?: unknown }
    const name = typeof input.name === 'string' ? input.name.trim().toLowerCase() : ''
    const role = input.role === 'owner' ? 'owner' : 'agent'
    const created = await createKey(name, role)
    return json({ key: created.key, name: created.info.name, role: created.info.role }, 201)
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    await owner(request)
    const id = new URL(request.url).searchParams.get('id')
    if (!id) return json({ error: 'id is required' }, 400)
    await revokeKey(id)
    return json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
