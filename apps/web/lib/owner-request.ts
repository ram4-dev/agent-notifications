import { AskError } from './asks'
import { identify, type Caller } from './auth'

// El owner administra desde la app (cookie) o con su clave; una cookie solo vale en su propio origen.
export async function requireOwnerRequest(request: Request): Promise<Caller> {
  const who = await identify(request)
  if (!who) throw new AskError('missing or unknown API key', 401)
  if (who.caller.role !== 'owner') throw new AskError('only the owner manages this', 403)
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
