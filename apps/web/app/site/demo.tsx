'use client'

import { useRef, useState } from 'react'
import { Play } from 'lucide-react'
import { HostingButton } from './buttons'
import s from './site.module.css'

export function Demo() {
  const player = useRef<HTMLVideoElement>(null)
  const [started, setStarted] = useState(false)
  const [failed, setFailed] = useState(false)

  function play() {
    const video = player.current
    if (!video) return
    setStarted(true)
    video.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    video.play().catch(error => {
      if (error.name !== 'AbortError') setFailed(true)
    })
  }

  return <>
    <div className={s.actions}>
      <button className={s.mainButton} onClick={play}>
        <Play size={15} fill="currentColor"/>Ver demo <span>0:29</span>
      </button>
      <HostingButton/>
    </div>
    <div className={s.frame} id="demo">
      <video ref={player} controls={started} poster="/demo.webp" playsInline preload="none"
        aria-label="Cómo enviar una pregunta y responder desde el celular" onEnded={() => setStarted(false)}>
        <source src="/demo.mp4" type="video/mp4"/>
        <track kind="captions" srcLang="es" src="/demo-es.vtt" label="Español" default/>
      </video>
      {!started && <button aria-label="Reproducir video de Agent Inbox" className={s.cover} onClick={play}>
        <span><Play size={27} fill="currentColor"/></span>
      </button>}
    </div>
    {failed && <p role="alert">No pudimos iniciar el video. <a href="/demo.mp4">Abrir el MP4</a></p>}
  </>
}
