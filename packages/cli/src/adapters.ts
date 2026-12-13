import type { Ask } from '@agent-notifications/core'
import { parseWake } from '@agent-notifications/core'

export interface Command {
  file: string
  args: string[]
  env?: Record<string, string>
  background?: boolean
  note: string
}

export function answerText(ask: Ask): string {
  return [
    `Rama respondió tu pregunta #${ask.id} (${ask.project}): "${ask.title}"`,
    ask.answer?.choice ? `Eligió: ${ask.answer.choice}` : '',
    `Respuesta: ${ask.answer?.text ?? ''}`,
  ].filter(Boolean).join('\n')
}

/** Where the answer goes, by the harness the ask names in `wake`. */
export function commandFor(ask: Ask, env: Record<string, string | undefined> = process.env): Command | null {
  const wake = parseWake(ask.wake)
  if (wake.kind === 'capy' || wake.kind === 'http') return null
  const text = answerText(ask)
  const scheme = (ask.wake ?? '').includes(':') ? ask.wake!.slice(0, ask.wake!.indexOf(':')) : ''
  const target = ask.wake?.slice(scheme.length + 1) ?? ''

  if (scheme === 'codex' && target)
    return { file: 'codex', args: ['queue', '--thread', target, '--message', text, '--resume'], note: `codex ${target}` }

  if (scheme === 'opencode' && target) {
    const attach = env.AN_OPENCODE_SERVER
    return {
      file: 'opencode',
      args: ['run', ...(attach ? ['--attach', attach] : []), '-s', target, '--', text],
      background: true,
      note: `opencode ${target}${attach ? ` vía ${attach}` : ''}`,
    }
  }

  if (scheme === 'pi' && target)
    return { file: 'pi', args: ['--session', target, '-p', text], background: true, note: `pi ${target}` }

  if (scheme === 'claude' && target)
    return { file: 'claude', args: ['--resume', target, '-p', text], background: true, note: `claude ${target}` }

  if (scheme === 'shell' && target)
    return {
      file: '/bin/sh',
      args: ['-lc', target],
      env: {
        AN_ASK_ID: ask.id,
        AN_ASK_PROJECT: ask.project,
        AN_ASK_TITLE: ask.title,
        AN_ANSWER: ask.answer?.text ?? '',
        AN_ANSWER_CHOICE: ask.answer?.choice ?? '',
        AN_ANSWER_TEXT: text,
      },
      note: 'shell',
    }

  return null
}
