import { grantMembership, listMemberships, revokeMembership } from '@/lib/memberships'
import { requireOwnerRequest } from '@/lib/owner-request'
import { ValidationError } from '@agent-notifications/core'
import { AskError } from '@/lib/asks'
import { body, json } from '@/lib/http'

function fail(error: unknown): Response {
  if (error instanceof AskError) return json({ error: error.message }, error.status)
  if (error instanceof ValidationError) return json({ error: error.message }, 400)
  if (error instanceof Error && /ya participa|va en minúsculas/.test(error.message)) return json({ error: error.message }, 400)
  console.error(error)
  return json({ error: 'internal error' }, 500)
}

export async function GET(request: Request): Promise<Response> {
  try {
    await requireOwnerRequest(request)
    return json({ members: await listMemberships() })
  } catch (error) {
    return fail(error)
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    await requireOwnerRequest(request)
    const input = (await body(request)) as { project?: unknown; agent?: unknown }
    if (typeof input.project !== 'string' || typeof input.agent !== 'string') return json({ error: 'Faltan project y agent' }, 400)
    return json({ member: await grantMembership(input.project, input.agent.trim().toLowerCase()) }, 201)
  } catch (error) {
    return fail(error)
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    await requireOwnerRequest(request)
    const id = new URL(request.url).searchParams.get('id')
    if (!id) return json({ error: 'id is required' }, 400)
    await revokeMembership(id)
    return json({ ok: true })
  } catch (error) {
    return fail(error)
  }
}
