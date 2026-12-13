'use client'

import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { HostingButton } from './buttons'
import s from './site.module.css'

export function Demo() {
  const player = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(true)

  useEffect(() => {
    const video = player.current
    if (!video) return
    const track = video.textTracks[0]
    if (track) track.mode = 'showing'
  }, [])

  function sound() {
    const video = player.current
    if (!video) return
    video.muted = !video.muted
    setMuted(video.muted)
    if (!video.muted) video.play().catch(() => {})
  }

  return <>
    <div className={s.actions}>
      <HostingButton/>
    </div>
    <div className={s.frame} id="demo">
      <video ref={player} autoPlay muted={muted} loop playsInline poster="/demo.webp" preload="metadata"
        aria-label="Cómo enviar una pregunta y responder desde el celular">
        <source src="/demo.mp4" type="video/mp4"/>
        <track kind="captions" srcLang="es" src="/demo-es.vtt" label="Español" default/>
      </video>
      <button className={s.sound} onClick={sound} aria-pressed={!muted}
        aria-label={muted ? 'Activar el sonido de la demo' : 'Silenciar la demo'}>
        {muted ? <><Volume2 size={16}/>Con sonido</> : <span className={s.live}>Sonando</span>}
      </button>
    </div>
  </>
}
