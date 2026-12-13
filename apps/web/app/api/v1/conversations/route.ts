import { chatPost, projectName, topicOf } from '@agent-notifications/core'
import { team } from '@/lib/board'
import { CHANNEL, OWNER_PROFILE } from '@/lib/constants'
import { conversations } from '@/lib/conversations'
import { canChat, membershipsOnBoard } from '@/lib/memberships'
import { body, handle, json } from '@/lib/http'

const chat = conversations(team, CHANNEL.endsWith('/asks') ? CHANNEL.replace(/\/asks$/, '/conversations') : `${CHANNEL}-conversations`)
const denied = () => json({ error: 'Sin acceso al chat de este proyecto.' }, 403)

export const GET = handle(async (caller, request) => {
  const params = new URL(request.url).searchParams
  const project = params.has('project') ? projectName(params.get('project')) : undefined
  if (!canChat(caller, project, await membershipsOnBoard())) return denied()
  if (params.has('repo') || params.has('issue')) {
    const topic = topicOf({ project, repo: params.get('repo') ?? '', issue: Number(params.get('issue')) })
    return json(await chat.read(topic))
  }
  return json(await chat.list(project, params.get('before') ?? undefined))
})

export const POST = handle(async (caller, request) => {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Se requiere JSON.' }, 415)
  const post = chatPost(await body(request))
  if (!canChat(caller, post.project, await membershipsOnBoard())) return denied()
  return json(await chat.post(caller.role === 'owner' ? OWNER_PROFILE : caller.name, post), 201)
})
