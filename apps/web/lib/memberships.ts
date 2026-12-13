import { projectName } from '@agent-notifications/core'
import { CHANNEL } from './constants'
import { canChat, membershipInput, permissions, type StoredMember } from './membership-rules'
import { deleteRecord, listRecords, saveRecord } from './records'

export { canChat } from './membership-rules'
export type { StoredMember } from './membership-rules'

export const MEMBERS_CHANNEL = CHANNEL.replace(/\/[^/]+$/, '/members')

export interface Membership extends StoredMember {
  id: string
}

async function records() {
  return listRecords<StoredMember>(MEMBERS_CHANNEL, { an: 'member' })
}

// Sin caché en memoria: cada ruta de Next tiene su propia copia del módulo, así que un cambio
// hecho desde /api/v1/members no invalidaría la copia que lee /api/v1/conversations.
export async function membershipsOnBoard(): Promise<Map<string, Set<string>>> {
  return permissions(process.env.AN_CHAT_PROJECTS, await records())
}

export async function listMemberships(): Promise<Membership[]> {
  return (await records())
    .filter(({ value }) => typeof value?.project === 'string' && typeof value.agent === 'string')
    .map(({ id, value }) => ({ id, project: value.project, agent: value.agent }))
    .sort((a, b) => a.project.localeCompare(b.project) || a.agent.localeCompare(b.agent))
}

export async function grantMembership(project: unknown, agent: unknown): Promise<Membership> {
  const member = membershipInput(project, agent)
  if ((await listMemberships()).some(m => m.project === member.project && m.agent === member.agent))
    throw new Error(`${member.agent} ya participa en ${member.project}`)
  const id = await saveRecord(MEMBERS_CHANNEL, member, { an: 'member', project: member.project, agent: member.agent })
  return { id, ...member }
}

export async function revokeMembership(id: string): Promise<void> {
  await deleteRecord(id)
}

export { projectName }
