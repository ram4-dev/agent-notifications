import { isAgentName, projectName } from '@agent-notifications/core'
import type { Caller } from './auth'

export interface StoredMember {
  project: string
  agent: string
}

// Lo que puede hacer cada agente en cada proyecto, sin tocar el board: el arranque por entorno
// y los registros de la app se juntan acá, así la regla se testea sola.
export function permissions(bootstrapJson: string | undefined, records: Array<{ value: StoredMember }>): Map<string, Set<string>> {
  const byProject = new Map<string, Set<string>>()
  const add = (project: unknown, agent: string) => {
    if (typeof project !== 'string') return
    const agents = byProject.get(project) ?? new Set<string>()
    agents.add(agent)
    byProject.set(project, agents)
  }
  let raw: Record<string, unknown> = {}
  try {
    raw = JSON.parse(bootstrapJson || '{}')
  } catch {}
  for (const [project, agents] of Object.entries(raw)) {
    if (!Array.isArray(agents)) continue
    for (const agent of agents) if (typeof agent === 'string' && isAgentName(agent)) add(project, agent)
  }
  for (const { value } of records) if (isAgentName(value?.agent)) add(value.project, value.agent)
  return byProject
}

export function canChat(caller: Caller, project: string | undefined, byProject: Map<string, Set<string>>): boolean {
  if (caller.role === 'owner') return true
  if (!project) return false
  return byProject.get(project)?.has(caller.name) ?? false
}

export function membershipInput(project: unknown, agent: unknown): StoredMember {
  const name = projectName(project)
  const who = typeof agent === 'string' ? agent.trim().toLowerCase() : ''
  if (!isAgentName(who)) throw new Error('el agente va en minúsculas, números y guiones, hasta 32 caracteres')
  return { project: name, agent: who }
}
