import { block } from '@vercel/board'
import {
  ANSWER_SCHEMA,
  ASK_SCHEMA,
  KINDS,
  PRIORITIES,
  kindLabel,
  priorityLabel,
  validateAnswerInput,
  ValidationError,
  validateAskInput,
  type Answer,
  type Ask,
  type Kind,
  type Priority,
  type Status,
  type Visual,
} from '@agent-notifications/core'
import type { Caller } from './auth'
import { team, type Team } from './board'
import { CHANNEL, OWNER_PROFILE } from './constants'

type Handle = Pick<Team, 'thread' | 'threads' | 'post' | 'reply' | 'label' | 'createSchema' | 'schemas' | 'as'>

const MESSAGE_LIMIT = 9_000
type Message = Awaited<ReturnType<Team['thread']>>['message']

export class AskError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

const ASK_ID = `${ASK_SCHEMA.name}@${ASK_SCHEMA.version}`
const ANSWER_ID = `${ANSWER_SCHEMA.name}@${ANSWER_SCHEMA.version}`
const str = { type: 'string' }
const strs = { type: 'array', items: str }

let schemas: Promise<unknown> | undefined

export function ensureSchemas(handle: Handle = team): Promise<unknown> {
  schemas ??= (handle as Team).schemas().then((have) => {
    const ids = new Set(have.map((s) => s.id))
    if (ids.has(ASK_ID) && ids.has(ANSWER_ID)) return
    return registerSchemas(handle)
  }).catch((error) => {
    schemas = undefined
    throw error
  })
  return schemas
}

export function registerSchemas(handle: Handle = team): Promise<unknown> {
  return Promise.all([
    handle.createSchema({
      ...ASK_SCHEMA,
      description: 'A question, decision or action an agent needs from Rama, with optional HTML visuals.',
      schema: {
        type: 'object',
        required: ['project', 'title', 'kind', 'priority', 'blocking', 'agent'],
        properties: {
          project: str, title: str, context: str, repo: str, wake: str, agent: str,
          kind: { enum: [...KINDS] }, priority: { enum: [...PRIORITIES] },
          blocking: { type: 'boolean' }, options: strs, links: strs,
          visuals: {
            type: 'array',
            items: { type: 'object', required: ['html'], properties: { title: str, html: str } },
          },
        },
      },
    }),
    handle.createSchema({
      ...ANSWER_SCHEMA,
      description: "Rama's answer to an agent-ask.",
      schema: { type: 'object', required: ['text'], properties: { text: str, choice: str } },
    }),
  ])
}

function render(a: ReturnType<typeof validateAskInput>, agent: string): string {
  const lines = [`**[${a.project}] ${a.title}**`, `${kindLabel(a.kind)} · ${priorityLabel(a.priority)}${a.blocking ? ' · bloquea' : ''} · de ${agent}`]
  if (a.context) lines.push('', a.context)
  if (a.options.length) lines.push('', ...a.options.map((o, i) => `${i + 1}. ${o}`))
  if (a.links.length) lines.push('', ...a.links.map((l) => `- ${l}`))
  return lines.join('\n')
}

function dataOf(message: Message | null | undefined, schema: string): Record<string, unknown> | undefined {
  const blocks = message?.blocks.filter((b) => b.schema === schema) ?? []
  return blocks.sort((a, b) => b.version - a.version)[0]?.data
}

export function toAsk(root: Message, replies: (Message | null)[]): Ask {
  const data = dataOf(root, ASK_SCHEMA.name)
  if (!data || root.labels.an !== 'ask') throw new AskError('not an ask', 404)
  const answerMessage = [...replies].reverse().find((m) => m && !m.deleted && dataOf(m, ANSWER_SCHEMA.name))
  const answerData = dataOf(answerMessage, ANSWER_SCHEMA.name)
  const answer: Answer | undefined = answerData
    ? { text: String(answerData.text), ...(answerData.choice ? { choice: String(answerData.choice) } : {}), at: answerMessage!.createdAt }
    : undefined
  return {
    id: root.id,
    project: String(data.project),
    title: String(data.title),
    context: String(data.context ?? ''),
    kind: data.kind as Kind,
    priority: (root.labels.priority ?? data.priority) as Priority,
    blocking: data.blocking === true,
    options: (data.options as string[] | undefined) ?? [],
    ...(data.repo ? { repo: String(data.repo) } : {}),
    links: (data.links as string[] | undefined) ?? [],
    visuals: (data.visuals as Visual[] | undefined) ?? [],
    ...(data.wake ? { wake: String(data.wake) } : {}),
    agent: String(data.agent),
    status: (root.labels.status ?? 'open') as Status,
    createdAt: root.createdAt,
    ...(answer ? { answer } : {}),
  }
}

export async function createAsk(caller: Caller, raw: unknown): Promise<Ask> {
  const a = validateAskInput(raw)
  await ensureSchemas()
  const data = Object.fromEntries(Object.entries({ ...a, agent: caller.name }).filter(([, v]) => v !== undefined))
  const text = `${render(a, caller.name)}\n\n${block(ASK_ID, data)}`
  if (text.length > MESSAGE_LIMIT)
    throw new ValidationError(`el mensaje quedaría en ${text.length} caracteres y el máximo es ${MESSAGE_LIMIT}: acortá el contexto o los gráficos`)
  const message = await team.as(caller.name).post(CHANNEL, {
    text,
    labels: {
      an: 'ask',
      status: 'open',
      project: a.project,
      kind: a.kind,
      priority: a.priority,
      blocking: a.blocking ? 'yes' : 'no',
      agent: caller.name,
    },
    noSync: true,
  })
  return toAsk(message as Message, [])
}

async function load(id: string, handle: Handle = team): Promise<{ ask: Ask; root: Message }> {
  let thread
  try {
    thread = await handle.thread(id)
  } catch (error) {
    if ((error as { status?: number }).status === 404 || (error as { code?: string }).code === 'not_found') throw new AskError('no such ask', 404)
    throw error
  }
  return { ask: toAsk(thread.message, thread.replies), root: thread.message }
}

export async function getAsk(caller: Caller, id: string, handle: Handle = team): Promise<Ask> {
  const { ask } = await load(id, handle)
  if (caller.role !== 'owner' && ask.agent !== caller.name) throw new AskError('no such ask', 404)
  return ask
}

export async function listAsks(caller: Caller, query: { status?: string; project?: string }): Promise<Ask[]> {
  const label: Record<string, string> = { an: 'ask' }
  if (caller.role !== 'owner') label.agent = caller.name
  if (query.status) label.status = query.status
  if (query.project) label.project = query.project
  const page = await team.threads({ channel: CHANNEL, label, limit: 100 })
  const asks: Ask[] = []
  for (const t of page.threads) {
    try {
      asks.push(toAsk(t.message, [t.last]))
    } catch {}
  }
  return asks.reverse()
}

export async function answerAsk(caller: Caller, id: string, raw: unknown): Promise<Ask> {
  if (caller.role !== 'owner') throw new AskError('only the owner answers', 403)
  const input = validateAnswerInput(raw)
  const { ask } = await load(id)
  if (ask.status !== 'open') throw new AskError(`this ask is ${ask.status}`, 409)
  const owner = team.as(OWNER_PROFILE)
  await owner.reply(id, { text: `${input.text}\n\n${block(ANSWER_ID, input)}`, noSync: true })
  await owner.label(id, { set: { status: 'answered' }, if: { status: 'open' } })
  return (await load(id)).ask
}

export async function ackAsk(caller: Caller, id: string): Promise<Ask> {
  const ask = await getAsk(caller, id)
  if (ask.status === 'delivered') return ask
  if (ask.status !== 'answered') throw new AskError(`this ask is ${ask.status}`, 409)
  await team.as(caller.name).label(id, { set: { status: 'delivered' }, if: { status: 'answered' } })
  return { ...ask, status: 'delivered' }
}

export async function cancelAsk(caller: Caller, id: string, raw: unknown): Promise<Ask> {
  const ask = await getAsk(caller, id)
  if (ask.status !== 'open') throw new AskError(`this ask is ${ask.status}`, 409)
  const reason = typeof (raw as { reason?: unknown })?.reason === 'string' ? (raw as { reason: string }).reason.slice(0, 1000) : ''
  const handle = team.as(caller.name)
  await handle.reply(id, { text: `Ya no hace falta${reason ? `: ${reason}` : '.'}`, noSync: true })
  await handle.label(id, { set: { status: 'cancelled' }, if: { status: 'open' } })
  return { ...ask, status: 'cancelled' }
}

export async function loadForWatcher(handle: Handle, id: string): Promise<Ask> {
  return (await load(id, handle)).ask
}
