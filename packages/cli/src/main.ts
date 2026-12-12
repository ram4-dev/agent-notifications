import { readFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { Client, type Ask } from '@agent-notifications/core'

const HELP = `an: preguntas de agentes para Rama

  an ask <título> --project <p> [--context <texto> | --context -] [--kind question|decision|action]
         [--priority p0|p1|p2|p3] [--blocking] [--option <o>]... [--repo <r>] [--link <url>]... [--wake <ref>]
         [--html <archivo|->]...
                         publica una pregunta y muestra su id
  an answers             respuestas que llegaron y todavía no leíste
  an ack <id>            marca una respuesta como leída
  an get <id>            una pregunta, con su respuesta si la hay
  an list [--status s] [--project p]
  an wait <id> [--timeout 10m]
                         espera la respuesta (solo si de verdad no podés seguir)
  an cancel <id> [--reason <texto>]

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
    case 'ask': {
      const title = rest.join(' ')
      const context = values.context === '-' ? await readStdin() : values.context
      const visuals = await Promise.all((values.html ?? []).map(async (file) => {
        const html = file === '-' ? await readStdin() : await readFile(file, 'utf8')
        const caption = /<title>([^<]{1,120})<\/title>/i.exec(html)?.[1]?.trim()
        return caption ? { title: caption, html } : { html }
      }))
      const ask = await api.ask({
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
      })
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
    default:
      throw new Error(`comando desconocido: ${command}. Probá an help`)
  }
}
