import { type CSSProperties } from 'react'
import { ArrowUpRight, Box, Braces, ChartColumn, Check, CheckCheck, CircleHelp, CirclePause, Clock3, Cpu, GitFork, Hand, Hexagon, Layers, Link2, Orbit, PanelsTopLeft, Puzzle, Sparkles, Triangle, Workflow, Zap } from 'lucide-react'
import { type Ask, kindLabel, priorityLabel } from '@agent-notifications/core'
import { ago, projectHue } from '@/lib/order'
import { AnswerForm } from './asks/[id]/answer-form'
import { Visual } from './visual'

export function Brand() {
  return <span className="brand"><svg aria-hidden="true" viewBox="0 0 36 36" width="32" height="32">
    <path fill="#8975fa" d="M2 21.5 18 30l16-8.5v5L18 35 2 26.5z"/>
    <path fill="#694ee5" d="M2 13.5 18 22l16-8.5v5L18 27 2 18.5z"/>
    <path fill="#5132ce" d="M2 10.5 18 2l16 8.5L18 19z"/>
    <path fill="#b9adff" d="m2 10.5 16-8.5 8 4.25-16 8.5z"/>
  </svg>Agent Inbox</span>
}

const glyphs = [Box, Orbit, Triangle, Hexagon, Cpu, Braces, Layers, PanelsTopLeft, Puzzle, Workflow]
export function Project({ name }: { name: string }) {
  const h = projectHue(name)
  const Glyph = glyphs[h % glyphs.length]
  return <span className="project" style={{ '--h': h } as CSSProperties}>
    <span className="project-mark"><Glyph size={15} strokeWidth={2.2}/></span><span>{name}</span>
  </span>
}

export function Priority({ value }: { value: Ask['priority'] }) {
  return <span className={'priority ' + value} title={priorityLabel(value)}>
    <span aria-hidden="true"><i/><i/><i/></span>{value.toUpperCase()}
  </span>
}

export function Agent({ name }: { name: string }) {
  const claude = name.toLowerCase().startsWith('claude')
  return <span className="agent">
    {claude ? <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
      {Array.from({length: 12}, (_, i) => <path key={i} d="M10 10V2" stroke="#de7754" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${i*30} 10 10)`}/>)}
    </svg> : <Sparkles size={15} color={`hsl(${projectHue(name)} 54% 56%)`} />}
    {name}
  </span>
}

const kinds = { question: CircleHelp, decision: GitFork, action: Hand }

export function AskDetail({ ask, now }: { ask: Ask; now: number }) {
  const Kind = kinds[ask.kind]
  return <article className="reading" key={ask.id}>
    <div className="read-scroll">
      <div className="read-inner">
        <div className="tags">
          <span className="kind"><Kind size={15}/>{kindLabel(ask.kind)}</span>
          <Priority value={ask.priority} />
          {ask.blocking && ask.status === 'open' && <span className="blocked"><CirclePause size={14}/>Bloqueante</span>}
        </div>
        <h1>{ask.title}</h1>
        <div className="author"><Agent name={ask.agent}/><span>·</span><time dateTime={ask.createdAt}>{ago(ask.createdAt, now)}</time></div>
        {ask.context && <div className="context">{ask.context}</div>}
        {ask.visuals?.length > 0 && <div className="visuals">{ask.visuals.map((visual, i) => <Visual key={i} visual={visual}/>)}</div>}
        {ask.repo && <div className="repo"><Braces size={16}/>{ask.repo}</div>}
        {ask.links.length > 0 && <ul className="links">
          {ask.links.map((url, i) => <li key={i}>
            {/^https?:\/\//i.test(url) ? <a href={url} target="_blank" rel="noreferrer">
              <Link2 size={16}/><span>{url.replace(/^https?:\/\//i, '')}</span><ArrowUpRight size={15}/>
            </a> : url}
          </li>)}
        </ul>}
        {ask.status === 'open' && ask.options.length > 0 && <fieldset className="options">
          <legend>Elegí una opción</legend>
          {ask.options.map((option, i) => <label key={i}>
            <input type="radio" name="choice" form="reply" value={option} required/>
            <span className="option-letter">{String.fromCharCode(65 + i)}</span>
            <span>{option}</span><span className="radio"><Check size={13} strokeWidth={3}/></span>
          </label>)}
        </fieldset>}
        {ask.status !== 'open' && <section className="result">
          {ask.status === 'cancelled' ? <><CirclePause size={18}/> El agente canceló esta pregunta.</> : <>
            <h2>Tu respuesta</h2>
            <p>{ask.answer?.text}</p>
            <div className="delivery">{ask.status === 'delivered'
              ? <><CheckCheck size={17}/>Entregada al agente</>
              : <><Clock3 size={15}/>Pendiente de entrega</>}
              {ask.answer && <time dateTime={ask.answer.at}> · {ago(ask.answer.at, now)}</time>}
            </div>
          </>}
        </section>}
      </div>
    </div>
    {ask.status === 'open' && <AnswerForm id={ask.id} hasOptions={ask.options.length > 0}/>}
  </article>
}

export function Empty({ filtered, view }: { filtered: boolean; view: number }) {
  const [title, description] = filtered ? ['Sin resultados', 'Probá con otro proyecto o búsqueda.'] : [
    ['Todo al día', 'Las nuevas preguntas van a aparecer acá.'],
    ['Sin bloqueantes', 'Ningún agente está esperando para seguir.'],
    ['Sin respuestas todavía', 'Acá vas a encontrar tus respuestas y su estado de entrega.'],
  ][view]
  return <div className="empty">
    <span>{filtered ? <CircleHelp/> : <Zap/>}</span>
    <strong>{title}</strong>
    <p>{description}</p>
  </div>
}
