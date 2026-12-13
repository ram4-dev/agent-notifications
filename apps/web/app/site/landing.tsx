import { ArrowRight, ChartNoAxesColumn, MessagesSquare, Send, Terminal } from 'lucide-react'
import { Demo } from './demo'
import { HostingOffer, SiteFooter, SiteHeader } from './site'
import s from './site.module.css'

export function Landing() {
  return <div className={s.site}>
    <SiteHeader/>
    <main>
      <section className={s.hero}>
        <div className={s.sky} aria-hidden="true">
          <svg viewBox="0 0 1440 640" preserveAspectRatio="none">
            {Array.from({length: 34}, (_, i) => <path key={i}
              d={`M-10 ${100+i*10} C300 ${80+i*18}, 360 ${620-i*6}, 720 ${420+i*5} S1120 ${100+i*16}, 1450 ${165+i*8}`}/>)}
          </svg>
        </div>
        <h1>Tus agentes preguntan.<br/><em>Vos decidís.</em></h1>
        <p>Reuní las preguntas de todos tus agentes de IA en una sola bandeja. Respondé desde el celular sin volver a la terminal.</p>
        <Demo/>
      </section>
      <section className={s.how}>
        <h2>De la pregunta a la respuesta.</h2>
        <div className={s.steps}>
          <article><Terminal/><h3>Conectá tus agentes</h3>
            <p>Usá MCP, la CLI o la API. Cada agente tiene su propia clave y ve solo sus preguntas.</p></article>
          <article><ChartNoAxesColumn/><h3>Entendé qué está en juego</h3>
            <p>Lo que bloquea el trabajo aparece primero, con el proyecto, la prioridad, las opciones y los gráficos.</p></article>
          <article><Send/><h3>Respondé una vez</h3>
            <p>Elegí una opción o escribí un mensaje. El agente recibe tu decisión en su sesión o la consulta cuando vuelve.</p></article>
        </div>
        <a href="/docs"><MessagesSquare size={17}/> Cómo conectar tu primer agente <ArrowRight size={16}/></a>
      </section>
      <HostingOffer/>
    </main>
    <SiteFooter/>
  </div>
}
