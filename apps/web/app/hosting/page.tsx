import { ArrowLeft, Cloud } from 'lucide-react'
import { SiteFooter, SiteHeader } from '../site/site'
import { HostingButton } from '../site/buttons'
import s from '../site/site.module.css'

export const metadata = { title: 'Hosting gestionado · Agent Inbox' }

export default async function Hosting({ searchParams }: { searchParams: Promise<{ reintentar?: string }> }) {
  const { reintentar } = await searchParams
  return <div className={s.site}>
    <SiteHeader/>
    <main className={s.soon}>
      <Cloud size={44}/>
      <h1>Hosting gestionado.<br/><em>Próximamente.</em></h1>
      <p>Estamos midiendo el interés antes de abrir el servicio. No hace falta dejar un correo ni una tarjeta.</p>
      {reintentar ? <>
        <p role="alert">No pudimos registrar tu interés. ¿Probamos de nuevo?</p>
        <HostingButton/>
      </> : <a href="/inicio"><ArrowLeft size={16}/>Volver a Agent Inbox</a>}
    </main>
    <SiteFooter/>
  </div>
}
