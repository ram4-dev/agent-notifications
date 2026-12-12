'use client'

import { useEffect, useRef, useState } from 'react'
import { buildVisualDoc, type Visual as VisualData } from '@agent-notifications/core/visual'

export function Visual({ visual }: { visual: VisualData }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [height, setHeight] = useState(0)
  const [doc] = useState(() => buildVisualDoc(visual.html))
  useEffect(() => {
    function measure(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow) return
      const data = event.data as { an?: string; height?: number } | null
      if (data?.an !== 'visual' || typeof data.height !== 'number') return
      setHeight(Math.min(1200, Math.max(32, Math.ceil(data.height))))
    }
    window.addEventListener('message', measure)
    return () => window.removeEventListener('message', measure)
  }, [])
  return <figure className={visual.title ? 'visual' : 'visual untitled'}>
    {visual.title && <figcaption>{visual.title}</figcaption>}
    <iframe ref={frame} title={visual.title || 'Gráfico de la pregunta'} srcDoc={doc} sandbox="allow-scripts"
      loading="lazy" scrolling="no" style={{ height: height || 140 }}/>
  </figure>
}
