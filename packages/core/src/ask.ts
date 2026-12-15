import { parseVisuals, VisualError, type Visual } from './visual.js'

export const KINDS = ['question', 'decision', 'action'] as const
export const PRIORITIES = ['p0', 'p1', 'p2', 'p3'] as const
export const STATUSES = ['open', 'answered', 'delivered', 'cancelled'] as const

export type Kind = (typeof KINDS)[number]
export type Priority = (typeof PRIORITIES)[number]
export type Status = (typeof STATUSES)[number]

export interface AskInput {
  project: string
  title: string
  context?: string
  kind?: Kind
  priority?: Priority
  blocking?: boolean
  options?: string[]
  repo?: string
  links?: string[]
  wake?: string
  visuals?: Visual[]
}

export interface Answer {
  text: string
  choice?: string
  at: string
}

export interface Ask {
  id: string
  project: string
  title: string
  context: string
  kind: Kind
  priority: Priority
  blocking: boolean
  options: string[]
  repo?: string
  links: string[]
  wake?: string
  visuals: Visual[]
  agent: string
  status: Status
  createdAt: string
  answer?: Answer
}

export const ASK_SCHEMA = { name: 'agent-ask', version: 2 } as const
export const ASK_SCHEMA_VERSIONS = [1, 2] as const
export const ANSWER_SCHEMA = { name: 'agent-answer', version: 1 } as const

const LABEL_SAFE = /^[^\u0000-\u001f\u007f]*$/
const NAME = /^[a-z][a-z0-9-]{0,31}$/

export class ValidationError extends Error {}

function str(value: unknown, field: string, max: number, required: boolean): string | undefined {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ValidationError(`${field} is required`)
    return undefined
  }
  if (typeof value !== 'string') throw new ValidationError(`${field} must be a string`)
  const trimmed = value.trim()
  if (required && !trimmed) throw new ValidationError(`${field} is required`)
  if (trimmed.length > max) throw new ValidationError(`${field} is longer than ${max} characters`)
  return trimmed
}

function labelValue(value: string | undefined, field: string): string | undefined {
  if (value === undefined) return undefined
  if (!LABEL_SAFE.test(value) || new TextEncoder().encode(value).length > 200)
    throw new ValidationError(`${field} must be one line under 200 bytes`)
  return value
}

function oneOf<T extends string>(value: unknown, field: string, allowed: readonly T[], fallback: T): T {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value !== 'string' || !allowed.includes(value as T))
    throw new ValidationError(`${field} must be one of ${allowed.join(', ')}`)
  return value as T
}

function list(value: unknown, field: string, maxItems: number, maxLength: number): string[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new ValidationError(`${field} must be a list of strings`)
  if (value.length > maxItems) throw new ValidationError(`${field} has more than ${maxItems} items`)
  return value.map((item, i) => str(item, `${field}[${i}]`, maxLength, true) as string)
}

export function validateAskInput(input: unknown): Required<Pick<AskInput, 'project' | 'title' | 'context' | 'kind' | 'priority' | 'blocking' | 'options' | 'links' | 'visuals'>> & Pick<AskInput, 'repo' | 'wake'> {
  if (!input || typeof input !== 'object') throw new ValidationError('body must be a JSON object')
  const x = input as Record<string, unknown>
  const context = str(x.context, 'context', 6000, true) as string
  const options = list(x.options, 'options', 8, 200)
  const kind = oneOf(x.kind, 'kind', KINDS, options.length ? 'decision' : 'question')
  if (kind === 'decision' && options.length < 2) throw new ValidationError('decision requires at least 2 options')
  if (x.blocking !== undefined && typeof x.blocking !== 'boolean') throw new ValidationError('blocking must be true or false')
  const wake = labelValue(str(x.wake, 'wake', 200, false), 'wake')
  const problem = wakeProblem(wake)
  if (problem) throw new ValidationError(problem)
  let visuals: Visual[]
  try {
    visuals = parseVisuals(x.visuals)
  } catch (error) {
    if (error instanceof VisualError) throw new ValidationError(error.message)
    throw error
  }
  return {
    project: labelValue(str(x.project, 'project', 80, true), 'project') as string,
    title: str(x.title, 'title', 300, true) as string,
    context,
    kind,
    priority: oneOf(x.priority, 'priority', PRIORITIES, 'p2'),
    blocking: x.blocking === true,
    options,
    repo: labelValue(str(x.repo, 'repo', 200, false), 'repo'),
    links: list(x.links, 'links', 10, 500),
    wake,
    visuals,
  }
}

export function validateAnswerInput(input: unknown): { text: string; choice?: string } {
  if (!input || typeof input !== 'object') throw new ValidationError('body must be a JSON object')
  const x = input as Record<string, unknown>
  const choice = str(x.choice, 'choice', 200, false)
  const text = str(x.text, 'text', 4000, false) ?? choice
  if (!text) throw new ValidationError('text or choice is required')
  return choice ? { text, choice } : { text }
}

export type Wake =
  | { kind: 'capy'; threadId: string }
  | { kind: 'http'; url: string }
  | { kind: 'none'; ref?: string }

const PRIVATE_HOST = /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|\[::1?\]|\[fd|\[fe80)/i

export function parseWake(wake?: string): Wake {
  const value = (wake ?? '').trim()
  if (!value) return { kind: 'none' }
  const index = value.indexOf(':')
  const scheme = index < 0 ? value : value.slice(0, index)
  const target = index < 0 ? '' : value.slice(index + 1)
  if (scheme === 'capy' && target) return { kind: 'capy', threadId: target }
  if ((scheme === 'http' || scheme === 'https') && target) return { kind: 'http', url: value }
  return { kind: 'none', ref: value }
}

export function wakeProblem(wake?: string): string | undefined {
  const parsed = parseWake(wake)
  if (parsed.kind !== 'http') return undefined
  let url: URL
  try {
    url = new URL(parsed.url)
  } catch {
    return 'wake: esa URL no es válida'
  }
  if (PRIVATE_HOST.test(url.hostname)) return 'wake: la URL apunta a una dirección privada; usá un endpoint público'
  return undefined
}

export function isAgentName(name: string): boolean {
  return NAME.test(name)
}

const PRIORITY_LABEL: Record<Priority, string> = { p0: 'P0 urgente', p1: 'P1 alta', p2: 'P2 normal', p3: 'P3 baja' }
const KIND_LABEL: Record<Kind, string> = { question: 'Pregunta', decision: 'Decisión', action: 'Acción tuya' }

export function priorityLabel(p: Priority): string {
  return PRIORITY_LABEL[p]
}

export function kindLabel(k: Kind): string {
  return KIND_LABEL[k]
}
