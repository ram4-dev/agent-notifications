import { spawn } from 'node:child_process'
import { mkdirSync, openSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { Client, parseWake, validateAskInput, type Ask } from '@agent-notifications/core'
import { commandFor, type Command } from './adapters.js'

const HELP = `an: preguntas de agentes para Rama

  an ask <título> --project <p> --context <texto>|--context - [--kind question|decision|action]
         [--priority p0|p1|p2|p3] [--blocking] [--option <o>]... [--repo <r>] [--link <url>]... [--wake <ref>]
         [--html <archivo|->]...
                         publica una pregunta y muestra su id. El título, el contexto y
                         (si es decision) al menos dos --option son obligatorios
  an answers             respuestas que llegaron y todavía no leíste
  an chat list --project <p> [--before <cursor>]
  an chat read --project <p> --repo <dueño/repo> --issue <n>
  an chat post <texto|-> --project <p> --repo <dueño/repo> --issue <n> [--request-id <id>]
  an ack <id>            marca una respuesta como leída
  an get <id>            una pregunta, con su respuesta si la hay
  an list [--status s] [--project p]
  an wait <id> [--timeout 10m]
                         espera la respuesta (solo si de verdad no podés seguir)
  an cancel <id> [--reason <texto>]
  an watch               queda escuchando y entrega cada respuesta al harness que
                         la pregunta nombró en --wake: codex:<sesión>, opencode:<sesión>,
                         pi:<sesión>, claude:<sesión> o shell:<comando>

Entorno: AN_URL (el gateway) y AN_KEY (la key de este agente).
--wake: cómo despertarte cuando llegue la respuesta, por ejemplo capy:<threadId>.
--html: un fragmento HTML autocontenido (SVG o CSS), sin recursos externos, para
        mostrar un gráfico junto a la pregunta. Hasta 2, 5 KB cada uno. El <title>
        del archivo, si lo tiene, es el título del gráfico.
--json imprime JSON.`

function duration(text: string): number {
  const m = /^(\d+)(s|m|h)?$/.exec(text)
  if (!m) throw new Error(`duración inválida: ${text}`)
  return Number(m[1]) * { s: 1_000, m: 60_000, h: 3_600_000 }[(m[2] ?? 's') as 's' | 'm' | 'h']
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer)
  return Buffer.concat(chunks).toString('utf8')
}

function logFile(id: string): string {
  const dir = join(homedir(), '.agent-notifications', 'logs')
  mkdirSync(dir, { recursive: true })
  return join(dir, `${id}.log`)
}

export function deliver(ask: Ask, out: (text: string) => void = console.log): 'sent' | 'skip' | 'none' {
  if (ask.status !== 'answered' || !ask.answer) return 'none'
  const wake = parseWake(ask.wake)
  if (wake.kind === 'capy' || wake.kind === 'http') return 'skip'
  const command = commandFor(ask)
  if (!command) {
    out(`${ask.id} sin wake reconocido (${ask.wake ?? 'ninguno'}): lo lee el agente con an answers`)
    return 'skip'
  }
  run(command, ask.id, out)
  return 'sent'
}

function run(command: Command, id: string, out: (text: string) => void): void {
  const log = logFile(id)
  const child = spawn(command.file, command.args, {
    detached: command.background,
    stdio: command.background ? ['ignore', openSync(log, 'a'), openSync(log, 'a')] : ['ignore', 'ignore', 'pipe'],
    env: { ...process.env, ...command.env },
  })
  if (command.background) {
    child.unref()
    out(`${id} entregada a ${command.note}; log en ${log}`)
    return
  }
  let errors = ''
  child.stderr?.on('data', (chunk) => {
    errors += String(chunk)
  })
  child.on('exit', (code) => {
    out(code === 0 ? `${id} entregada a ${command.note}` : `${id} falló en ${command.note} (${code}): ${errors.trim().split('\n').slice(-2).join(' ')}`)
  })
}

export function format(ask: Ask): string {
  const lines = [`${ask.id}  [${ask.project}] ${ask.status}  ${ask.priority}  ${ask.title}`]
  if (ask.answer) lines.push(`  respuesta: ${ask.answer.choice ? `(${ask.answer.choice}) ` : ''}${ask.answer.text}`)
  return lines.join('\n')
}

export async function main(argv: string[], client?: Client, out: (s: string) => void = console.log): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      project: { type: 'string' },
      issue: { type: 'string' },
      before: { type: 'string' },
      'request-id': { type: 'string' },
      context: { type: 'string' },
      kind: { type: 'string' },
      priority: { type: 'string' },
      blocking: { type: 'boolean' },
      option: { type: 'string', multiple: true },
      repo: { type: 'string' },
      link: { type: 'string', multiple: true },
      wake: { type: 'string' },
      html: { type: 'string', multiple: true },
      status: { type: 'string' },
      timeout: { type: 'string' },
      reason: { type: 'string' },
      once: { type: 'boolean' },
      interval: { type: 'string' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  const [command, ...rest] = positionals
  if (!command || values.help || command === 'help') {
    out(HELP)
    return 0
  }
  const api = client ?? Client.fromEnv()
  const show = (x: Ask | Ask[]) => out(values.json ? JSON.stringify(x, null, 2) : Array.isArray(x) ? x.map(format).join('\n') || 'Nada.' : format(x))
  const id = () => {
    if (!rest[0]) throw new Error(`falta el id: an ${command} <id>`)
    return rest[0]
  }

  switch (command) {
    case 'chat': {
      const [action, ...words] = rest
      const topic = { project: values.project ?? '', repo: values.repo ?? '', issue: Number(values.issue) }
      if (action === 'list') {
        const page = await api.conversations(topic.project, values.before)
        const lines = page.conversations.map(c => `${c.repo}#${c.issue} · ${c.count} mensajes · ${c.last?.text.slice(0, 90) ?? ''}`)
        if (page.older) lines.push(`Más: --before ${page.older}`)
        out(values.json ? JSON.stringify(page) : lines.join('\n') || 'Sin conversaciones.')
      } else if (action === 'read') {
        const result = await api.conversation(topic)
        out(values.json ? JSON.stringify(result) : result.messages.map(m => `${m.createdAt} · ${m.author}\n${m.text}`).join('\n\n') || 'Sin mensajes.')
      } else if (action === 'post') {
        const result = await api.postMessage(topic, words.join(' ') === '-' ? await readStdin() : words.join(' '), values['request-id'])
        out(values.json ? JSON.stringify(result) : result.message.id)
      } else throw new Error('Usá an chat list, read o post.')
      return 0
    }
    case 'ask': {
      const title = rest.join(' ')
      const context = values.context === '-' ? await readStdin() : values.context
      const visuals = await Promise.all((values.html ?? []).map(async (file) => {
        const html = file === '-' ? await readStdin() : await readFile(file, 'utf8')
        const caption = /<title>([^<]{1,120})<\/title>/i.exec(html)?.[1]?.trim()
        return caption ? { title: caption, html } : { html }
      }))
      const ask = await api.ask(validateAskInput({
        project: values.project ?? '',
        title,
        context,
        kind: values.kind as never,
        priority: values.priority as never,
        blocking: values.blocking,
        options: values.option,
        repo: values.repo,
        links: values.link,
        wake: values.wake,
        ...(visuals.length ? { visuals } : {}),
      }))
      if (values.json) show(ask)
      else out(ask.id)
      return 0
    }
    case 'answers':
      show(await api.answers())
      return 0
    case 'ack':
      show(await api.ack(id()))
      return 0
    case 'get':
      show(await api.get(id()))
      return 0
    case 'list':
      show(await api.list({ status: values.status, project: values.project }))
      return 0
    case 'wait': {
      const ask = await api.wait(id(), { timeoutMs: values.timeout ? duration(values.timeout) : undefined })
      show(ask)
      return ask.status === 'open' ? 2 : 0
    }
    case 'cancel':
      show(await api.cancel(id(), values.reason))
      return 0
    case 'watch': {
      const seconds = Math.max(1, Number(values.interval ?? 5))
      const seen = new Set<string>()
      for (;;) {
        const waiting = await api.answers()
        for (const ask of waiting) {
          if (seen.has(ask.id)) continue
          const delivery = deliver(ask, out)
          if (delivery === 'skip') continue
          if (delivery === 'sent') await api.ack(ask.id)
          seen.add(ask.id)
        }
        if (values.once) return 0
        await new Promise((resolve) => setTimeout(resolve, seconds * 1000))
      }
    }
    default:
      throw new Error(`comando desconocido: ${command}. Probá an help`)
  }
}
