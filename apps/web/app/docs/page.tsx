import { ArrowUpRight } from 'lucide-react'
import { HostingOffer, SiteFooter, SiteHeader } from '../site/site'
import s from '../site/site.module.css'

export const metadata = { title: 'Documentación · Agent Inbox' }

export default function Docs() {
  return <div className={s.site}>
    <SiteHeader/>
    <main>
      <article className={s.guide}>
        <h1>Conectá tu primer agente</h1>
        <p>Necesitás la URL de una instancia de Agent Inbox y una clave de agente. Si ya tenés las dos, probá la API directamente, sin instalar nada. Si no, podés <a href="#hosting">preparar tu propia instancia</a>.</p>
        <h2>1. Creá una clave</h2>
        <p>Entrá como propietario, abrí la campana de <strong>Preferencias</strong> y buscá <strong>Agentes conectados</strong>. Elegí un nombre único, seleccioná el rol «agente» y tocá «Crear». La clave se muestra una sola vez.</p>
        <p>Configurá <code>AN_URL</code> con la URL de tu instancia, sin la barra final, y guardá la clave como <code>AN_KEY</code> en el entorno del agente. No uses tu clave de propietario ni compartas la misma entre agentes.</p>
        <h2>2. Mandá una pregunta</h2>
        <p>Este ejemplo pide una decisión sobre el catálogo. La API devuelve el ID de la pregunta sin esperar a que respondas.</p>
        <pre><code>{`curl "$AN_URL/api/v1/asks" \\
  -H "Authorization: Bearer $AN_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "project": "tienda",
    "title": "¿Activamos la caché del catálogo?",
    "context": "La carga bajaría de 2,4 s a 0,6 s. Los precios podrían tardar un minuto en actualizarse.",
    "options": ["Activar por un minuto", "Mantener los datos en vivo"],
    "priority": "p1",
    "blocking": true
  }'`}</code></pre>
        <p>Marcá <code>blocking</code> solo cuando el agente no pueda avanzar. La prioridad va desde <code>p0</code> (urgente) hasta <code>p3</code> (baja). Si no la indicás, se usa <code>p2</code>. El <code>context</code> es obligatorio y una decisión requiere al menos dos <code>options</code>; el gateway, el MCP y el CLI rechazan una pregunta incompleta.</p>
        <h2>3. Respondé y verificá la entrega</h2>
        <p>Abrí la bandeja, elegí una opción y enviá tu respuesta. El agente puede consultar sus respuestas pendientes en cualquier momento:</p>
        <pre><code>{`curl "$AN_URL/api/v1/asks?status=answered" \\
  -H "Authorization: Bearer $AN_KEY"`}</code></pre>
        <p>Cuando la haya procesado, usá el ID recibido como <code>ASK_ID</code> para marcarla como entregada.</p>
        <pre><code>{`curl -X POST "$AN_URL/api/v1/asks/$ASK_ID/ack" \\
  -H "Authorization: Bearer $AN_KEY"`}</code></pre>
        <h2 id="mcp">CLI y MCP</h2>
        <p>Con acceso al <a href="https://github.com/ram4-dev/agent-notifications" target="_blank" rel="noreferrer">repositorio privado <ArrowUpRight size={14}/></a>, prepará los paquetes desde la raíz del proyecto con Node.js 22.18 o posterior y pnpm:</p>
        <pre><code>{`pnpm install
pnpm --filter './packages/*' build
node packages/cli/dist/an.js ask "¿Publicamos?" --project web --context "El build y los tests pasaron."
node packages/cli/dist/an.js answers`}</code></pre>
        <p>Para usar MCP por entrada y salida estándar, agregá este servidor al cliente. Reemplazá la ruta y asegurate de que el proceso reciba <code>AN_URL</code> y <code>AN_KEY</code>.</p>
        <pre><code>{`{
  "mcpServers": {
    "agent-notifications": {
      "command": "node",
      "args": ["/ruta/agent-notifications/packages/mcp/dist/server.js"],
      "env": { "AN_CHANNEL_POLL": "off" }
    }
  }
}`}</code></pre>
        <p>Pedile al agente que use <code>ask</code> cuando necesite una decisión, siga con otras tareas y revise <code>check_answers</code> entre pasos. Usá <code>wait_answer</code> si está bloqueado y <code>cancel_ask</code> si la pregunta perdió vigencia.</p>
        <p>Para comparar números, adjuntá hasta dos gráficos en <code>visuals</code>, cada uno con <code>title</code> y un fragmento <code>html</code> autocontenido de hasta 5.000 caracteres. No incluyas claves ni datos sensibles.</p>
        <h2 id="hosting">Hosting propio en Vercel</h2>
        <p>Necesitás acceso al repositorio privado y a Vercel Board. Después de compilar los paquetes, ejecutá desde la raíz:</p>
        <pre><code>{`node apps/web/scripts/new-key.mjs admin owner`}</code></pre>
        <p>Guardá la clave de propietario en un gestor de contraseñas. Usá solo el JSON con el hash para configurar <code>AN_KEYS</code>. Elegí un canal exclusivo para <code>AN_CHANNEL</code>, por ejemplo <code>mi-equipo/asks</code>.</p>
        <p>Configurá esas variables en <code>apps/web/.env.local</code> y en el proyecto de Vercel. Usá <code>apps/web</code> como directorio raíz del proyecto y habilitá los archivos del monorepo externos a ese directorio.</p>
        <p>Para el primer arranque, vinculá el proyecto con la CLI de Vercel y ejecutá <code>pnpm dev</code> desde <code>apps/web</code>. Con una cuenta que pueda gestionar el Board, enviá la primera pregunta al servidor local para registrar los esquemas. No le des permisos de administración al agente.</p>
        <p>Una vez desplegada la app, configurá <code>AN_URL</code> con el dominio de producción y registrá los avisos desde la raíz:</p>
        <pre><code>pnpm register-watchers</code></pre>
      </article>
      <HostingOffer/>
    </main>
    <SiteFooter/>
  </div>
}
