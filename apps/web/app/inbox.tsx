'use client'

import { useEffect, useRef, useState, useTransition, type MouseEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { motion, MotionConfig } from 'motion/react'
import {
  ArrowLeft, ArrowUpDown, ArrowUpRight, Bell, ChartColumn, Check, CheckCheck, ChevronDown, ChevronUp, CircleCheck,
  CirclePause, Inbox as Tray, ListFilter, LogOut, MessagesSquare, RefreshCw, Search, X,
} from 'lucide-react'
import { type Ask, kindLabel } from '@agent-notifications/core'
import { ago } from '@/lib/order'
import { Agent, AskDetail, Brand, Empty, Priority, Project } from './components'
import { logout } from './actions'
import { Keys } from './keys'
import { Members } from './members'
import { PushToggle } from './push-toggle'

const views = [
  { label: 'Bandeja', icon: Tray },
  { label: 'Bloqueantes', icon: CirclePause },
  { label: 'Respondidas', icon: CheckCheck },
]
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Inbox({ open, recent, now }: { open: Ask[]; recent: Ask[]; now: number }) {
  const params = useSearchParams()
  const router = useRouter()
  const [refreshing, startRefresh] = useTransition()
  const id = params.get('ask')
  const [tab, setTab] = useState(0)
  const view = id && recent.some(a => a.id === id) ? 2 : tab
  const [project, setProject] = useState('')
  const [search, setSearch] = useState('')
  const [newest, setNewest] = useState(false)
  const [stamp, setStamp] = useState(now)
  const [sent, setSent] = useState(false)
  const [preferencesOpen, setPreferencesOpen] = useState(false)
  const prefs = useRef<HTMLDialogElement>(null)
  const filters = useRef<HTMLDialogElement>(null)
  const queue = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const blocking = open.filter(a => a.blocking)
  const source = [open, blocking, recent][view]
  const projects = Array.from(new Set(source.map(a => a.project))).sort()
  const term = normalize(search.trim())
  const items = source.filter(a => (!project || a.project === project) && (!term ||
    normalize([a.project, a.title, a.context, a.agent, a.answer?.text, ...a.options].join(' ')).includes(term)))
  if (newest) items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const selected = id ? items.find(a => a.id === id) : items[0]
  const index = selected ? items.indexOf(selected) : -1
  const detail = Boolean(id && selected)
  const refresh = () => startRefresh(() => router.refresh())

  useEffect(() => {
    setStamp(now)
    const timer = setInterval(() => setStamp(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [now])
  useEffect(() => {
    if (!params.has('respondida')) return
    setSent(true)
    window.history.replaceState(null, '', '/')
  }, [params])
  useEffect(() => {
    if (!sent) return
    const timer = setTimeout(() => setSent(false), 3500)
    return () => clearTimeout(timer)
  }, [sent])
  useEffect(() => {
    if (id) queue.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [id])
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key === '/' && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) && !prefs.current?.open && !filters.current?.open) {
        event.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])

  function clearSelection() {
    if (id) window.history.replaceState(null, '', '/')
    queue.current?.scrollTo(0, 0)
  }
  function changeView(i: number) {
    setTab(i)
    setProject('')
    setSearch('')
    setNewest(false)
    clearSelection()
  }
  function filterBy(value: string) {
    setProject(value)
    filters.current?.close()
    clearSelection()
  }
  function select(ask: Ask) {
    const url = '/?ask=' + encodeURIComponent(ask.id)
    if (id) window.history.replaceState(null, '', url)
    else window.history.pushState(null, '', url)
  }
  function follow(event: MouseEvent, ask: Ask) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    select(ask)
  }
  const projectList = <>
    <button aria-pressed={!project} onClick={() => filterBy('')}><ListFilter size={16}/>Todos los proyectos</button>
    {projects.map(name => <button key={name} aria-pressed={project === name} onClick={() => filterBy(name)}>
      <Project name={name}/><small>{source.filter(a => a.project === name).length}</small>
    </button>)}
  </>
  function showPreferences() {
    setPreferencesOpen(true)
    prefs.current?.showModal()
  }
  const settings = <button className="icon" aria-label="Notificaciones y cuenta" onClick={showPreferences}><Bell/></button>

  return <MotionConfig reducedMotion="user">
    <main className={'workspace' + (detail ? ' showing' : '')}>
      <aside className="rail">
        <Brand/>
        <nav aria-label="Bandejas">
          {views.map(({ label, icon: Icon }, i) => <button key={label} aria-pressed={view === i} onClick={() => changeView(i)}>
            {view === i && <motion.span className="highlight" layoutId="active" transition={{type: 'spring', stiffness: 430, damping: 36}}/>}
            <Icon size={18}/><span>{label}</span>{i < 2 && <small>{i ? blocking.length : open.length}</small>}
          </button>)}
          <button onClick={() => router.push('/conversations')} aria-label="Conversaciones"><MessagesSquare size={18}/><span>Chat</span></button>
        </nav>
        <div className="projects">
          <h2>Proyectos</h2>
          {projectList}
        </div>
        <div className="profile">
          <button onClick={showPreferences}><span className="avatar">R</span>Rama Dev</button>
          {settings}
        </div>
      </aside>
      <section className="feed" aria-label="Lista de preguntas">
        <header className="toolbar">
          <h1>{views[view].label} <span>{items.length}</span></h1>
          <button className="icon" aria-label="Actualizar bandeja" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={refreshing ? 'spin' : ''}/>
          </button>
          <div className="mobile">{settings}</div>
        </header>
        <div className="tools">
          <label className="search"><Search size={17}/>
            <input type="search" ref={input} aria-label="Buscar" placeholder="Buscar preguntas…" value={search}
              onChange={e => { setSearch(e.target.value); clearSelection() }}/>
            {!search && <kbd>/</kbd>}
          </label>
          <button className="icon mobile" aria-label="Filtrar por proyecto" aria-pressed={!!project}
            onClick={() => filters.current?.showModal()}><ListFilter/></button>
          <button className="icon" title={newest ? 'Restaurar orden inicial' : 'Más nuevas primero'}
            aria-label="Más nuevas primero" aria-pressed={newest} onClick={() => { setNewest(!newest); clearSelection() }}>
            <ArrowUpDown/>
          </button>
        </div>
        {project && <button className="filter-chip" onClick={() => filterBy('')}><Project name={project}/><X size={15}/></button>}
        <div className="queue" ref={queue}>
          {!items.length && <Empty filtered={!!project || !!term} view={view}/>}
          {items.map((a, i) => <div key={a.id}>
            {!newest && view === 0 && (i === 0 || items[i-1].blocking !== a.blocking) && <h2>
              {a.blocking && <span className="signal"/>}{a.blocking ? 'Bloqueantes' : 'Pendientes'}
              <span className="rule"/>
            </h2>}
            <a className="item" href={'/asks/' + encodeURIComponent(a.id)} aria-current={selected === a}
              onClick={event => follow(event, a)}>
              <div className="item-top"><Project name={a.project}/><time>{ago(a.answer?.at ?? a.createdAt, stamp)}</time></div>
              <h3>{a.title}</h3>
              <div className="item-bottom"><Agent name={a.agent}/><span>·</span>{kindLabel(a.kind)}
                {a.visuals.length > 0 && <ChartColumn className="visual-badge" size={15} aria-label="Incluye gráfico"/>}
                {view !== 2 ? <Priority value={a.priority}/> : a.status === 'delivered'
                  ? <CheckCheck className="done" aria-label="Entregada" size={16}/>
                  : <Check className="done" aria-label="Pendiente de entrega" size={16}/>}
              </div>
            </a>
          </div>)}
        </div>
      </section>
      <section className="detail" aria-label="Detalle">
        {selected ? <>
          <header className="toolbar">
            <button className="icon back mobile" aria-label="Volver a la bandeja" onClick={() => { setTab(view); window.history.replaceState(null, '', '/') }}><ArrowLeft/></button>
            <Project name={selected.project}/>
            <div className="pager">
              <span>{index + 1} de {items.length}</span>
              <button className="icon" aria-label="Anterior" disabled={!index} onClick={() => select(items[index-1])}><ChevronUp/></button>
              <button className="icon" aria-label="Siguiente" disabled={index === items.length-1} onClick={() => select(items[index+1])}><ChevronDown/></button>
            </div>
          </header>
          <AskDetail ask={selected} now={stamp}/>
        </> : <div className="idle"><CircleCheck size={36}/><span>Sin preguntas para mostrar</span></div>}
      </section>
      <dialog ref={filters} aria-label="Filtrar por proyecto" onClick={event => { if (event.target === event.currentTarget) filters.current?.close() }}>
        <div className="dialog-body">
          <header><h2>Proyectos</h2><button aria-label="Cerrar" className="icon" onClick={() => filters.current?.close()}><X/></button></header>
          <div className="projects">{projectList}</div>
        </div>
      </dialog>
      <dialog ref={prefs} aria-label="Preferencias" onClose={() => setPreferencesOpen(false)} onClick={event => { if (event.target === event.currentTarget) prefs.current?.close() }}>
        <div className="dialog-body">
          <header><h2>Preferencias</h2><button aria-label="Cerrar" className="icon" onClick={() => prefs.current?.close()}><X/></button></header>
          {preferencesOpen && <><PushToggle/><Keys/><Members/></>}
          <div className="site-links">
            <a href="/interes">Interés en hosting <ArrowUpRight size={15}/></a>
            <a href="/inicio">Ver landing <ArrowUpRight size={15}/></a>
          </div>
          <form action={logout}><button className="logout"><LogOut size={17}/>Cerrar sesión</button></form>
        </div>
      </dialog>
      {sent && <div role="status" className="toast"><Check size={17}/>Respuesta enviada</div>}
    </main>
  </MotionConfig>
}
