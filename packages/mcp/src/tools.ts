import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { KINDS, PRIORITIES, type Ask, type Client } from '@agent-notifications/core'

export const INSTRUCTIONS = `agent-notifications es la bandeja donde le hacés preguntas a Rama (el dueño) cuando necesitás una respuesta, una decisión o una acción suya.

- Usá ask cuando estés trabado o necesites una decisión de producto, un secreto o una acción que solo él puede hacer. Poné el proyecto, un título que se entienda solo y el contexto mínimo para responder sin abrir nada más.
- Después de preguntar, seguí con todo lo que no dependa de la respuesta. Usá wait_answer solo si de verdad no podés avanzar.
- Las respuestas llegan como eventos <channel source="agent-notifications" ask_id="..."> cuando Claude Code tiene channels activos. Si no, revisalas con check_answers entre pasos. Cada respuesta que leés queda marcada como entregada.
- Si una pregunta ya no hace falta, cancelala con cancel_ask.`

function text(value: unknown) {
  return { content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }
}

function brief(ask: Ask) {
  return { id: ask.id, project: ask.project, title: ask.title, status: ask.status, answer: ask.answer }
}

export function buildServer(client: Client): McpServer {
  const server = new McpServer(
    { name: 'agent-notifications', version: '0.1.0' },
    { capabilities: { experimental: { 'claude/channel': {} } }, instructions: INSTRUCTIONS },
  )

  server.registerTool(
    'ask',
    {
      description: 'Le hace una pregunta a Rama. Devuelve el id enseguida; la respuesta llega después.',
      inputSchema: {
        project: z.string().describe('Proyecto o repo al que corresponde'),
        title: z.string().describe('La pregunta, entendible sin más contexto'),
        context: z.string().optional().describe('Lo mínimo para responder: qué estás haciendo, qué probaste, qué recomendás'),
        kind: z.enum(KINDS).optional().describe('question, decision (con options) o action (algo que tiene que hacer Rama)'),
        priority: z.enum(PRIORITIES).optional().describe('p0 urgente … p3 baja; por defecto p2'),
        blocking: z.boolean().optional().describe('true si no podés seguir nada sin la respuesta'),
        options: z.array(z.string()).max(8).optional().describe('Opciones para elegir, si es una decisión'),
        repo: z.string().optional(),
        links: z.array(z.string()).max(10).optional(),
        wake: z.string().optional().describe('Cómo despertarte, por ejemplo capy:<threadId>'),
      },
    },
    async (input) => text(brief(await client.ask(input))),
  )

  server.registerTool(
    'check_answers',
    { description: 'Trae las respuestas nuevas de Rama y las marca como entregadas.', inputSchema: {} },
    async () => {
      const answered = await client.answers()
      for (const ask of answered) await client.ack(ask.id)
      return text(answered.length ? answered.map(brief) : 'No hay respuestas nuevas.')
    },
  )

  server.registerTool(
    'wait_answer',
    {
      description: 'Espera la respuesta a una pregunta. Solo si no podés seguir con otra cosa.',
      inputSchema: { id: z.string(), timeout_minutes: z.number().min(1).max(60).optional() },
    },
    async ({ id, timeout_minutes }) => {
      const ask = await client.wait(id, { timeoutMs: (timeout_minutes ?? 10) * 60_000 })
      if (ask.status === 'answered') await client.ack(ask.id)
      return text(brief(ask))
    },
  )

  server.registerTool(
    'cancel_ask',
    { description: 'Cancela una pregunta que ya no hace falta.', inputSchema: { id: z.string(), reason: z.string().optional() } },
    async ({ id, reason }) => text(brief(await client.cancel(id, reason))),
  )

  return server
}

export function channelEvent(ask: Ask) {
  const answer = ask.answer!
  return {
    method: 'notifications/claude/channel',
    params: {
      content: `Rama respondió "${ask.title}" (${ask.project}): ${answer.choice ? `eligió "${answer.choice}". ` : ''}${answer.text}`,
      meta: { ask_id: ask.id, project: ask.project },
    },
  }
}

export async function pushAnswers(server: McpServer, client: Client): Promise<number> {
  const answered = await client.answers()
  for (const ask of answered) {
    if (!ask.answer) continue
    await server.server.notification(channelEvent(ask) as never)
    await client.ack(ask.id)
  }
  return answered.length
}

export function startChannel(server: McpServer, client: Client, intervalMs: number): () => void {
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      await pushAnswers(server, client)
    } catch (error) {
      console.error(`agent-notifications: ${(error as Error).message}`)
    } finally {
      running = false
    }
  }
  const timer = setInterval(tick, intervalMs)
  timer.unref?.()
  return () => clearInterval(timer)
}
