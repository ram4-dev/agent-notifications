import { ValidationError } from './ask.js'

export interface Topic {
  project: string
  repo: string
  issue: number
}

export interface ChatPost extends Topic {
  text: string
  requestId: string
}

export interface ChatMessage {
  id: string
  author: string
  text: string
  createdAt: string
}

export interface Conversation extends Topic {
  id: string
  last: ChatMessage | null
  count: number
}

export function projectName(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(value))
    throw new ValidationError('Proyecto inválido: usá el identificador en minúsculas.')
  return value
}

export function topicOf(input: Partial<Topic>): Topic {
  const project = projectName(input.project)
  const { repo, issue } = input
  if (typeof repo !== 'string' || !/^[\w-]{1,64}\/[\w.-]{1,100}$/.test(repo))
    throw new ValidationError('Indicá el repositorio como dueño/repo.')
  if (typeof issue !== 'number' || !Number.isSafeInteger(issue) || issue < 1)
    throw new ValidationError('Indicá un número de issue positivo.')
  return { project, repo: repo.toLowerCase(), issue }
}

export function chatPost(raw: unknown): ChatPost {
  if (!raw || typeof raw !== 'object') throw new ValidationError('Falta el mensaje.')
  const { text, requestId } = raw as Partial<ChatPost>
  if (typeof text !== 'string' || !text.trim() || text.length > 8000)
    throw new ValidationError('El mensaje debe tener entre 1 y 8000 caracteres.')
  if (typeof requestId !== 'string' || !/^[\w.-]{1,100}$/.test(requestId))
    throw new ValidationError('Indicá un requestId válido para este envío.')
  return { ...topicOf(raw), text: text.trim(), requestId }
}
