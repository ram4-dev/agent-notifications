import { createKey, listKeys, revokeKey } from '@/lib/keys'
import { requireOwnerRequest } from '@/lib/owner-request'
import { AskError } from '@/lib/asks'
import { ValidationError } from '@agent-notifications/core'
import { body, json } from '@/lib/http'

function fail(error: unknown): Response {
  if (error instanceof AskError) return json({ error: error.message }, error.status)
  if (error instanceof ValidationError) return json({ error: error.message }, 400)
  if (error instanceof Error && /ya existe|nombre va/.test(error.message)) return json({ error: error.message }, 400)
  console.error(error)
  return json({ error: 'internal error' }, 500)
}

export async function GET(request: Request): Promise<Response> {
  try {
    await requireOwnerRequest(request)
    return json({ keys: await listKeys() })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireOwnerRequest(request)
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
    await requireOwnerRequest(request)
    const id = new URL(request.url).searchParams.get('id')
    if (!id) return json({ error: 'id is required' }, 400)
    await revokeKey(id)
    return json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
