import { createHash } from 'node:crypto'
import type { MessageView } from '@vercel/board'
import type { ChatMessage, ChatPost, Conversation, Topic } from '@agent-notifications/core'
import type { Team } from './board'
import type { Caller } from './auth'

export function canChat(caller: Caller, project: string | undefined): boolean {
  if (caller.role === 'owner') return true
  if (!project) return false
  const projects = JSON.parse(process.env.AN_CHAT_PROJECTS || '{}')
  const names = projects[project]
  return Array.isArray(names) && names.includes(caller.name)
}

function labels({ project, repo, issue }: Topic) {
  return { an: 'conversation', project, repo, issue: String(issue) }
}

function message(m: MessageView): ChatMessage {
  return { id: m.id, text: m.text, author: m.labels.author ?? 'Desconocido', createdAt: m.createdAt }
}

const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

export function conversations(board: Team, channel: string) {
  async function root(topic: Topic) {
    const page = await board.threads({ channel, label: labels(topic), limit: 1 })
    return page.threads[0]?.message
  }

  return {
    async list(project?: string, before?: string) {
      const label = { an: 'conversation', ...(project ? { project } : {}) }
      const page = await board.threads({ channel, label, limit: 50, before })
      const conversations: Conversation[] = page.threads.map(({ message: m, last, replies }) => ({
        id: m.id, project: m.labels.project, repo: m.labels.repo, issue: Number(m.labels.issue),
        count: replies, last: last ? message(last) : null,
      }))
      return { conversations, older: page.older ?? null }
    },
    async read(topic: Topic) {
      const thread = await root(topic)
      if (!thread) return { messages: [] }
      const { replies } = await board.thread(thread.id)
      return { messages: replies.filter(m => !m.deleted).map(message) }
    },
    async post(author: string, post: ChatPost) {
      const { project, repo, issue, text, requestId } = post
      const thread = await root(post) ?? await board.post(channel, {
        id: key(channel, project, repo, String(issue)),
        text: `${project} · ${repo}#${issue}`, labels: labels(post), noSync: true,
      })
      const reply = await board.as(author).reply(thread.id, {
        id: key(channel, thread.id, author, requestId), text, labels: { author }, noSync: true,
      })
      return { message: message(reply) }
    },
  }
}
