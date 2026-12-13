'use client'

import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, Plus, Trash2, Users } from 'lucide-react'
import type { KeyInfo } from '@/lib/keys'
import type { Membership } from '@/lib/memberships'

async function call(method: string, path: string, payload?: unknown): Promise<unknown> {
  const res = await fetch(path, {
    method,
    headers: payload === undefined ? {} : { 'content-type': 'application/json' },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`)
  return data
}

export function Members() {
  const [members, setMembers] = useState<Membership[] | null>(null)
  const [keys, setKeys] = useState<KeyInfo[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [project, setProject] = useState('')
  const [agent, setAgent] = useState('')

  const refresh = useCallback(async () => {
    try {
      const [{ members }, { keys }] = await Promise.all([
        call('GET', '/api/v1/members') as Promise<{ members: Membership[] }>,
        call('GET', '/api/v1/keys') as Promise<{ keys: KeyInfo[] }>,
      ])
      setMembers(members)
      setKeys(keys)
    } catch (problem) {
      setError((problem as Error).message)
      setMembers([])
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function grant() {
    setBusy(true)
    setError(null)
    try {
      await call('POST', '/api/v1/members', { project, agent })
      setProject('')
      setAgent('')
      await refresh()
    } catch (problem) {
      setError((problem as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function revoke(id: string) {
    setBusy(true)
    setError(null)
    try {
      await call('DELETE', '/api/v1/members?id=' + encodeURIComponent(id))
      await refresh()
    } catch (problem) {
      setError((problem as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const agents = keys.filter(key => key.role === 'agent')
  return <section className="keys members">
    <strong>Chat por proyecto</strong>
    <p>Quién puede leer y publicar en las conversaciones de diseño. Sin participación, solo vos ves el proyecto.</p>
    {members === null && <p>Cargando…</p>}
    {members?.length === 0 && <p>Todavía no hay agentes en ningún proyecto.</p>}
    {members?.map(member => <div className="key-row" key={member.id}>
      <span className="key-who"><Users size={16}/>{member.agent}</span>
      <span className="key-role">{member.project}</span>
      <button className="icon" aria-label={`Sacar a ${member.agent} de ${member.project}`} title="Sacar" disabled={busy} onClick={() => revoke(member.id)}>
        <Trash2/>
      </button>
    </div>)}
    <form className="new-key-form" onSubmit={event => { event.preventDefault(); grant() }}>
      <label htmlFor="chat-project">Sumar un agente a un proyecto</label>
      <div className="new-key-input">
        <input id="chat-project" value={project} onChange={event => setProject(event.target.value)}
          placeholder="proyecto, por ejemplo twitch-predict" required pattern="[a-z0-9][a-z0-9._-]*" autoComplete="off" autoCapitalize="none" spellCheck={false}/>
        <select value={agent} onChange={event => setAgent(event.target.value)} aria-label="Agente" required>
          <option value="">agente…</option>
          {agents.map(key => <option key={key.id} value={key.name}>{key.name}</option>)}
        </select>
        <button className="primary" disabled={busy || !project || !agent} aria-label="Sumar al chat">
          {busy ? <LoaderCircle className="spin" size={16}/> : <Plus size={16}/>}<span>Sumar</span>
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  </section>
}
