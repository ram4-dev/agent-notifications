import { createAsk, listAsks } from '@/lib/asks'
import { body, handle, json } from '@/lib/http'

export const POST = handle(async (caller, request) => json({ ask: await createAsk(caller, await body(request)) }, 201))

export const GET = handle(async (caller, request) => {
  const params = new URL(request.url).searchParams
  return json({ asks: await listAsks(caller, { status: params.get('status') ?? undefined, project: params.get('project') ?? undefined }) })
})
