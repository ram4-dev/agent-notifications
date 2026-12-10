import type { Ask } from '@agent-notifications/core'
import { kindLabel } from '@agent-notifications/core'
import { ago, projectHue } from '@/lib/order'

export function ProjectChip({ project }: { project: string }) {
  const h = projectHue(project)
  return (
    <span className="chip" style={{ background: `hsl(${h} 70% 50% / .18)`, color: `hsl(${h} 60% 45%)` }}>
      {project}
    </span>
  )
}

export function AskMeta({ ask }: { ask: Ask }) {
  return (
    <div className="meta">
      <span className={`chip ${ask.priority}`}>{ask.priority.toUpperCase()}</span>
      {ask.blocking && <span className="chip block">bloquea</span>}
      <ProjectChip project={ask.project} />
      <span>{kindLabel(ask.kind)}</span>
      <span>· {ask.agent}</span>
      <span>· {ago(ask.createdAt)}</span>
    </div>
  )
}

export function AskCard({ ask }: { ask: Ask }) {
  return (
    <a className="card" href={`/asks/${ask.id}`}>
      <AskMeta ask={ask} />
      <div className="title">{ask.title}</div>
      {ask.context && <div className="muted">{ask.context.length > 140 ? `${ask.context.slice(0, 140)}…` : ask.context}</div>}
      {ask.answer && <div className="answer">{ask.answer.text}</div>}
    </a>
  )
}
