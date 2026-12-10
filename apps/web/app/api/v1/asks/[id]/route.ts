import { getAsk } from '@/lib/asks'
import { handle, json } from '@/lib/http'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return handle(async (caller) => json({ ask: await getAsk(caller, id) }))(request)
}
