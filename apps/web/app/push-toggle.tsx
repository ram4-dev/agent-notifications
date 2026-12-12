'use client'

import { useEffect, useState } from 'react'
import { subscribe, unsubscribe } from './actions'

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export function PushToggle() {
  const [state, setState] = useState<'loading' | 'unsupported' | 'install' | 'off' | 'on' | 'denied'>('loading')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      const ios = /iPhone|iPad/.test(navigator.userAgent)
      setState(ios && !(navigator as { standalone?: boolean }).standalone ? 'install' : 'unsupported')
      return
    }
    navigator.serviceWorker.getRegistration('/').then(async (reg) => {
      if (Notification.permission === 'denied') return setState('denied')
      setState((await reg?.pushManager.getSubscription()) ? 'on' : 'off')
    }).catch(() => setState('unsupported'))
  }, [])

  async function enable() {
    setBusy(true)
    setError(false)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'off')
        return
      }
      await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      })
      await subscribe(JSON.parse(JSON.stringify(sub)))
      setState('on')
    } catch {
      setError(Notification.permission !== 'denied')
      setState(Notification.permission === 'denied' ? 'denied' : 'off')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    setError(false)
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
      if (sub) {
        await unsubscribe(sub.endpoint)
        await sub.unsubscribe()
      }
      setState('off')
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="notifications">
      <strong>Notificaciones</strong>
      {state === 'loading' && <p>Comprobando permisos…</p>}
      {state === 'unsupported' && <p>Este navegador no admite notificaciones.</p>}
      {state === 'install' && <p>Elegí Compartir → Agregar a inicio y abrí la app desde el ícono para recibir avisos.</p>}
      {state === 'denied' && <p>Para recibir avisos, habilitá las notificaciones en la configuración de este sitio.</p>}
      {(state === 'on' || state === 'off') && (
        <button role="switch" aria-label="Notificaciones en este dispositivo" aria-checked={state === 'on'}
          disabled={busy} onClick={state === 'on' ? disable : enable}>
          Avisos en este dispositivo<span/>
        </button>
      )}
      {error && <p role="alert" className="error">No se pudo cambiar esta preferencia. Volvé a intentar.</p>}
    </div>
  )
}
