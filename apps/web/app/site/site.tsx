import { ArrowRight, ArrowUpRight, LockKeyhole } from 'lucide-react'
import { Brand } from '../components'
import { HostingButton } from './buttons'
import s from './site.module.css'

const repo = 'https://github.com/ram4-dev/agent-notifications'

export function SiteHeader() {
  return <header className={s.header}>
    <a href="/inicio" aria-label="Agent Inbox · Inicio"><Brand/></a>
    <div className={s.links}>
      <a href="/docs">Documentación</a>
      <a href={repo} target="_blank" rel="noreferrer" title="Repositorio privado · requiere acceso">
        <LockKeyhole size={14}/>GitHub<ArrowUpRight size={14}/>
      </a>
      <a className={s.enter} href="/login">Entrar<ArrowRight size={16}/></a>
    </div>
  </header>
}

export function SiteFooter() {
  return <footer className={s.footer}>
    <a href="/inicio"><Brand/></a>
    <a href="/docs">Documentación</a>
    <a href={repo} target="_blank" rel="noreferrer">GitHub privado <ArrowUpRight size={14}/></a>
  </footer>
}

export function HostingOffer() {
  return <section className={s.offer}>
    <div>
      <h2>¿No querés hostearlo vos?</h2>
      <p>Estamos preparando una versión gestionada. Nosotros nos encargamos del servidor y las actualizaciones.</p>
      <a href="/docs#hosting">Prefiero hostearlo por mi cuenta <ArrowUpRight size={15}/></a>
    </div>
    <HostingButton/>
  </section>
}
