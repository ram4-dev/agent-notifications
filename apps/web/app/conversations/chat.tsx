'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowUp, Hash, Inbox, MessagesSquare, Plus, RefreshCw, X } from 'lucide-react'
import { topicOf, type ChatMessage, type Conversation, type Topic } from '@agent-notifications/core'
import { Brand, Project } from '../components'
import { ago } from '@/lib/order'

const endpoint = '/api/v1/conversations'
const topicKey = (t: Topic) => `${t.project}:${t.repo}#${t.issue}`
const clock = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' })

async function request<T>(query: string, options?: RequestInit): Promise<T> {
  const res = await fetch(endpoint + query, options)
  if (res.status === 401) throw new Error('Sesión vencida. Volvé a iniciar sesión.')
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'No se pudo conectar.')
  return data
}

export function Chat() {
  const [topics, setTopics] = useState<Conversation[]>([])
  const [selected, select] = useState<Topic>()
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [revision, refresh] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const [invalid, setInvalid] = useState('')
  const projects = [...new Set(topics.map(t => t.project))].sort()
  const visible = topics.filter(t => !filter || t.project === filter)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const all: Conversation[] = []
        let before: string | null = null
        do {
          const page: { conversations: Conversation[]; older: string | null } = await request(
            before ? `?before=${encodeURIComponent(before)}` : '', { signal: controller.signal })
          all.push(...page.conversations)
          before = page.older
        } while (before)
        setTopics(all.sort((a, b) => (b.last?.createdAt ?? '').localeCompare(a.last?.createdAt ?? '')))
        setError('')
      } catch {
        if (!controller.signal.aborted) setError('No pudimos actualizar las conversaciones. Reintentá.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    const timer = setInterval(() => { if (!document.hidden) refresh(n => n + 1) }, 30000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [revision])

  function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    try {
      const topic = topicOf({ project: String(data.get('project')).trim(), repo: String(data.get('repo')).trim(), issue: Number(data.get('issue')) })
      setFilter('')
      select(topic)
      dialog.current?.close()
    } catch (e) {
      setInvalid((e as Error).message)
    }
  }

  return <main className={`chat ${selected ? 'chat-open' : ''}`}>
    <aside>
      <div className="chat-top"><Brand/><a href="/"><Inbox size={16}/> Bandeja</a></div>
      <header className="toolbar">
        <h1>Conversaciones</h1>
        <button className="icon" aria-label="Actualizar" onClick={() => refresh(n => n + 1)}><RefreshCw/></button>
        <button aria-label="Nueva conversación" className="icon new-chat" onClick={() => { setInvalid(''); dialog.current?.showModal() }}><Plus/></button>
      </header>
      <select aria-label="Filtrar por proyecto" value={filter} onChange={e => { setFilter(e.target.value); select(undefined) }}>
        <option value="">Todos los proyectos</option>
        {projects.map(p => <option key={p}>{p}</option>)}
      </select>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="chat-list">
        {visible.map(t => <button key={t.id} aria-current={!!selected && topicKey(t) === topicKey(selected)} onClick={() => select(t)}>
          <span><Project name={t.project}/><small>{t.last && ago(t.last.createdAt)}</small></span>
          <strong>{t.repo} #{t.issue}</strong>
          <span className="preview">{t.last ? `${t.last.author}: ${t.last.text}` : 'Sin mensajes'}</span>
        </button>)}
        {!visible.length && <p>{loading ? 'Cargando…' : 'Sin conversaciones. Usá + para abrir un issue.'}</p>}
      </div>
    </aside>
    {selected ? <Thread key={topicKey(selected)} topic={selected} close={() => select(undefined)} sent={() => refresh(n => n + 1)}/>
      : <section className="chat-empty"><MessagesSquare size={34}/><h2>Conversaciones por issue</h2><p>Elegí un hilo o abrí uno con el botón +.</p></section>}
    <dialog ref={dialog} className="chat-dialog">
      <form onSubmit={open}>
        <header><h2>Abrir conversación</h2><button type="button" aria-label="Cerrar" onClick={() => dialog.current?.close()}><X size={18}/></button></header>
        <label>Proyecto<input name="project" required placeholder="twitch-predict" list="projects"/></label>
        <datalist id="projects">{projects.map(p => <option key={p}>{p}</option>)}</datalist>
        <label>Repositorio<input name="repo" required placeholder="dueño/repo"/></label>
        <label>Issue<input name="issue" required type="number" min="1" placeholder="42"/></label>
        {invalid && <p className="error" role="alert">{invalid}</p>}
        <button className="primary">Abrir hilo</button>
      </form>
    </dialog>
  </main>
}

function Thread({ topic, close, sent }: { topic: Topic; close: () => void; sent: () => void }) {
  const { project, repo, issue } = topic
  const [messages, setMessages] = useState<ChatMessage[]>()
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [stale, setStale] = useState(false)
  const [revision, refresh] = useState(0)
  const pending = useRef('')
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function read() {
      try {
        if (document.hidden) return
        const query = new URLSearchParams({ project, repo, issue: String(issue) })
        const result = await request<{ messages: ChatMessage[] }>(`?${query}`, { signal: controller.signal })
        setMessages(result.messages)
        setStale(false)
      } catch {
        if (!controller.signal.aborted) setStale(true)
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(read, 10000)
      }
    }
    void read()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [project, repo, issue, revision])

  useEffect(() => {
    if (log.current && follow.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages?.length])

  async function send(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim() || sending) return
    setSending(true)
    setError('')
    pending.current ||= crypto.randomUUID()
    try {
      await request('', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ project, repo, issue, text: draft, requestId: pending.current }),
      })
      pending.current = ''
      setDraft('')
      follow.current = true
      refresh(n => n + 1)
      sent()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSending(false)
    }
  }

  return <section className="chat-thread">
    <header className="toolbar">
      <button className="icon chat-back" aria-label="Volver a conversaciones" onClick={close}><ArrowLeft/></button>
      <div><Project name={project}/><h2>{repo} <Hash size={15}/>{issue}</h2></div>
      <button className="icon" aria-label="Actualizar mensajes" onClick={() => refresh(n => n + 1)}><RefreshCw/></button>
    </header>
    {stale && <p role="alert" className="error">No se pudo actualizar el hilo. Reintentando…</p>}
    <div ref={log} role="log" className="chat-log" onScroll={e => {
      const el = e.currentTarget
      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    }}>
      {!messages?.length && !stale && <p>{messages ? 'Escribí el primer mensaje de este issue.' : 'Cargando…'}</p>}
      {messages?.map(m => <article key={m.id}>
        <span className="chat-initial" data-owner={m.author === 'rama'}>{m.author[0]?.toUpperCase()}</span>
        <div><strong>{m.author}</strong><time dateTime={m.createdAt}>{clock.format(new Date(m.createdAt))}</time><p>{m.text}</p></div>
      </article>)}
    </div>
    <form className="chat-send" onSubmit={send}>
      {error && <p role="alert" className="error">{error}</p>}
      <div><textarea aria-label="Mensaje" placeholder="Escribí un mensaje…" rows={2} maxLength={8000} disabled={sending} value={draft}
        onChange={e => { setDraft(e.target.value); pending.current = '' }}
        onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') e.currentTarget.form?.requestSubmit() }}/>
        <button aria-label="Enviar mensaje" disabled={sending || !draft.trim()}><ArrowUp size={19}/></button></div>
      <small>Los mensajes no despiertan agentes ni autorizan cambios.</small>
    </form>
  </section>
}
