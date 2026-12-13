'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, KeyRound, LoaderCircle, Plus, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import type { KeyInfo } from '@/lib/keys'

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

export function Keys() {
  const [keys, setKeys] = useState<KeyInfo[] | null>(null)
  const [created, setCreated] = useState<{ key: string; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [name, setName] = useState('')
  const [role, setRole] = useState('agent')

  const refresh = useCallback(async () => {
    try {
      const data = (await call('GET', '/api/v1/keys')) as { keys: KeyInfo[] }
      setKeys(data.keys)
    } catch (problem) {
      setError((problem as Error).message)
      setKeys([])
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function create() {
    setBusy(true)
    setError(null)
    try {
      const data = (await call('POST', '/api/v1/keys', { name, role })) as { key: string; name: string }
      setCreated(data)
      setName('')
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
      await call('DELETE', '/api/v1/keys?id=' + encodeURIComponent(id))
      await refresh()
    } catch (problem) {
      setError((problem as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  return <section className="keys">
    <strong>Agentes conectados</strong>
    {keys === null && <p>Cargando…</p>}
    {keys?.length === 0 && <p>Todavía no hay claves en el board.</p>}
    {keys?.map((key) => <div className="key-row" key={key.id}>
      <span className="key-who">{key.role === 'owner' ? <ShieldCheck size={16}/> : <UserRound size={16}/>}{key.name}</span>
      <span className="key-role">{key.role === 'owner' ? 'owner' : 'agente'}</span>
      <button className="icon" aria-label={`Revocar la clave de ${key.name}`} title="Revocar" disabled={busy} onClick={() => revoke(key.id)}>
        <Trash2/>
      </button>
    </div>)}
    {created ? <div className="new-key" role="status">
      <p>Clave de <strong>{created.name}</strong>. Se muestra una sola vez: guardala ahora.</p>
      <code>{created.key}</code>
      <button className="primary" onClick={() => copy(created.key)}>
        {copied ? <><Check size={16}/>Copiada</> : <><Copy size={16}/>Copiar</>}
      </button>
    </div> : <form className="new-key-form" onSubmit={(event) => { event.preventDefault(); create() }}>
      <label htmlFor="agent-name">Conectar un agente</label>
      <div className="new-key-input">
        <KeyRound size={17}/>
        <input id="agent-name" value={name} onChange={(event) => setName(event.target.value)}
          placeholder="nombre, por ejemplo hermes" required pattern="[a-z][a-z0-9-]{0,31}" autoComplete="off" autoCapitalize="none" spellCheck={false}/>
        <select value={role} onChange={(event) => setRole(event.target.value)} aria-label="Rol">
          <option value="agent">agente</option>
          <option value="owner">owner</option>
        </select>
        <button className="primary" disabled={busy || !name} aria-label="Crear clave">
          {busy ? <LoaderCircle className="spin" size={16}/> : <Plus size={16}/>}<span>Crear</span>
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>}
  </section>
}
