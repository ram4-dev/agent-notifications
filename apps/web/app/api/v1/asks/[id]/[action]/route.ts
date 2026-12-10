import { ackAsk, answerAsk, cancelAsk } from '@/lib/asks'
import { body, handle, json } from '@/lib/http'

export async function POST(request: Request, { params }: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await params
  return handle(async (caller, req) => {
    if (action === 'answer') return json({ ask: await answerAsk(caller, id, await body(req)) })
    if (action === 'ack') return json({ ask: await ackAsk(caller, id) })
    if (action === 'cancel') return json({ ask: await cancelAsk(caller, id, await req.json().catch(() => ({}))) })
    return json({ error: 'unknown action' }, 404)
  })(request)
}
