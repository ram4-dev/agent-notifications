import { ValidationError } from '@agent-notifications/core'
import { callerOf, type Caller } from './auth'
import { AskError } from './asks'

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

export function handle(fn: (caller: Caller, request: Request) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const caller = await callerOf(request)
    if (!caller) return json({ error: 'missing or unknown API key' }, 401)
    try {
      return await fn(caller, request)
    } catch (error) {
      if (error instanceof ValidationError) return json({ error: error.message }, 400)
      if (error instanceof AskError) return json({ error: error.message }, error.status)
      console.error(error)
      return json({ error: 'internal error' }, 500)
    }
  }
}

export async function body(request: Request): Promise<unknown> {
  try {
    return await request.json()
  } catch {
    throw new ValidationError('body must be JSON')
  }
}
