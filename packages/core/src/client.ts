import type { Ask, AskInput } from './ask.js'
import { chatPost, projectName, topicOf, type ChatMessage, type Conversation, type Topic } from './chat.js'

export interface ClientOptions {
  url: string
  key: string
  fetch?: typeof fetch
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export class Client {
  readonly #url: string
  readonly #key: string
  readonly #fetch: typeof fetch

  constructor(options: ClientOptions) {
    if (!options.url) throw new Error('AN_URL is not set: the gateway URL, like https://agent-notifications.vercel.app')
    if (!options.key) throw new Error('AN_KEY is not set: this agent\'s API key')
    this.#url = options.url.replace(/\/+$/, '')
    this.#key = options.key
    this.#fetch = options.fetch ?? fetch
  }

  static fromEnv(env: Record<string, string | undefined> = process.env): Client {
    return new Client({ url: env.AN_URL ?? '', key: env.AN_KEY ?? '' })
  }

  async #call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await this.#fetch(`${this.#url}/api/v1${path}`, {
      method,
      headers: { authorization: `Bearer ${this.#key}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    const json = text ? JSON.parse(text) : {}
    if (!res.ok) throw new ApiError(json.error ?? `HTTP ${res.status}`, res.status)
    return json as T
  }

  ask(input: AskInput): Promise<Ask> {
    return this.#call<{ ask: Ask }>('POST', '/asks', input).then((r) => r.ask)
  }

  get(id: string): Promise<Ask> {
    return this.#call<{ ask: Ask }>('GET', `/asks/${encodeURIComponent(id)}`).then((r) => r.ask)
  }

  list(query: { status?: string; project?: string } = {}): Promise<Ask[]> {
    const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v) as [string, string][]).toString()
    return this.#call<{ asks: Ask[] }>('GET', `/asks${qs ? `?${qs}` : ''}`).then((r) => r.asks)
  }

  answers(): Promise<Ask[]> {
    return this.list({ status: 'answered' })
  }

  conversations(project: string, before?: string): Promise<{ conversations: Conversation[]; older: string | null }> {
    const query = new URLSearchParams({ project: projectName(project) })
    if (before) query.set('before', before)
    return this.#call('GET', `/conversations?${query}`)
  }

  conversation(topic: Topic): Promise<{ messages: ChatMessage[] }> {
    const { project, repo, issue } = topicOf(topic)
    return this.#call('GET', `/conversations?${new URLSearchParams({ project, repo, issue: String(issue) })}`)
  }

  postMessage(topic: Topic, text: string, requestId: string = crypto.randomUUID()): Promise<{ message: ChatMessage }> {
    return this.#call('POST', '/conversations', chatPost({ ...topic, text, requestId }))
  }

  ack(id: string): Promise<Ask> {
    return this.#call<{ ask: Ask }>('POST', `/asks/${encodeURIComponent(id)}/ack`).then((r) => r.ask)
  }

  cancel(id: string, reason?: string): Promise<Ask> {
    return this.#call<{ ask: Ask }>('POST', `/asks/${encodeURIComponent(id)}/cancel`, { reason }).then((r) => r.ask)
  }

  answer(id: string, input: { text?: string; choice?: string }): Promise<Ask> {
    return this.#call<{ ask: Ask }>('POST', `/asks/${encodeURIComponent(id)}/answer`, input).then((r) => r.ask)
  }

  async wait(id: string, options: { timeoutMs?: number; intervalMs?: number } = {}): Promise<Ask> {
    const deadline = Date.now() + (options.timeoutMs ?? 10 * 60_000)
    const interval = options.intervalMs ?? 5_000
    for (;;) {
      const ask = await this.get(id)
      if (ask.status !== 'open' || Date.now() >= deadline) return ask
      await new Promise((r) => setTimeout(r, Math.min(interval, Math.max(0, deadline - Date.now()))))
    }
  }
}
