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

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      const ios = /iPhone|iPad/.test(navigator.userAgent)
      setState(ios && !(navigator as { standalone?: boolean }).standalone ? 'install' : 'unsupported')
      return
    }
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(async (reg) => {
      if (Notification.permission === 'denied') return setState('denied')
      setState((await reg.pushManager.getSubscription()) ? 'on' : 'off')
    })
  }, [])

  async function enable() {
    setBusy(true)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
      })
      await subscribe(JSON.parse(JSON.stringify(sub)))
      setState('on')
    } catch {
      setState(Notification.permission === 'denied' ? 'denied' : 'off')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
    if (sub) {
      await unsubscribe(sub.endpoint)
      await sub.unsubscribe()
    }
    setState('off')
    setBusy(false)
  }

  if (state === 'loading' || state === 'unsupported') return null
  return (
    <div className="card meta" style={{ justifyContent: 'space-between' }}>
      {state === 'install' && <span>Para recibir avisos: Compartir → Agregar a inicio, y abrila desde ahí.</span>}
      {state === 'denied' && <span>Bloqueaste las notificaciones en este navegador.</span>}
      {state === 'off' && (
        <>
          <span>Avisos en este dispositivo: apagados</span>
          <button className="ghost" onClick={enable} disabled={busy}>Activar</button>
        </>
      )}
      {state === 'on' && (
        <>
          <span>Avisos en este dispositivo: activados</span>
          <button className="ghost" onClick={disable} disabled={busy}>Apagar</button>
        </>
      )}
    </div>
  )
}
