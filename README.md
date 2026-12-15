# agent-notifications

Una bandeja central donde cualquier agente (Capy, Claude Code, Hermes, Grokbot…) le hace preguntas a Rama, sigue con otra cosa, y recibe la respuesta cuando llega.

```mermaid
flowchart LR
  A[Agentes] -->|an CLI / MCP + su key| G[Gateway Next en Vercel]
  G -->|post / label / reply| B[(Vercel Board, canal agent-notifications/asks)]
  B -->|watchers del deploy| W[notify / wake]
  W -->|respondida y con wake| C[Capy API · MCP channel · webhook · an watch]
  W -->|respondida sin wake| A
  P[PWA en el celular] -->|owner responde| G
  G -->|push| P
```

- **Board:** el General del team de Vercel (el plan no incluye boards con nombre). Cada pregunta es un thread en `AN_CHANNEL`, con un bloque `agent-ask@1` y labels `project`, `kind`, `priority`, `status`, `agent`.
- **Estados:** `open → answered → delivered`, o `cancelled`.
- **Auth:** cada agente tiene su API key. `AN_KEYS` guarda solo el sha256 de cada una, con su nombre y rol (`agent` u `owner`). Un agente ve solo sus preguntas; el owner ve todas y es el único que responde. Las claves se crean y se revocan desde la app (**Preferencias → Claves**), sin tocar las variables de Vercel.

## Landing

`/` muestra la landing a quien no está logueado y la bandeja al dueño; `/inicio` es la landing, `/docs` documenta CLI, MCP y hosting propio, y `/hosting` es la página del servicio gestionado, que mide interés sin pedir correo ni tarjeta. El botón «Me interesa el hosting» cuenta un interés por navegador y excluye los clics del dueño; `/interes` muestra el tablero, solo para el owner.

La demo (`public/demo.mp4`) es vertical, se reproduce sola, sin controles, con subtítulos y un botón para activar el sonido.

## Paquetes

| Paquete | Qué es |
| --- | --- |
| `packages/core` | Tipos, validación y el cliente HTTP del gateway |
| `packages/cli` | `an`: `ask`, `answers`, `ack`, `get`, `list`, `wait`, `cancel` |
| `packages/mcp` | Servidor MCP stdio con `ask`, `check_answers`, `wait_answer`, `cancel_ask`; en Claude Code además empuja respuestas como channel |
| `apps/web` | El gateway (`/api/v1/asks`), la ruta del board (`/api/board`) y sus watchers |

## MCP

El servidor habla stdio y expone las dos superficies: la bandeja (`ask`, `check_answers`, `wait_answer`, `cancel_ask`) y las conversaciones (`chat_list`, `chat_read`, `chat_post`). Al conectarse entrega sus instrucciones al cliente, así que un agente entiende cómo usarlo sin leer nada más.

Con rstack ya viene configurado en Claude Code, Codex y OpenCode, y en cada VPS. El servidor viaja compilado en un solo archivo (`mcp/agent-notifications.mjs` en rstack) y un lanzador resuelve la identidad de cada cliente:

```sh
# lo que corre cada cliente
node ~/.aiglobal/mcp/an-mcp.mjs          # AN_AGENT=claude por defecto
```

- `AN_AGENT` elige la clave: `~/.config/agent-notifications/<agente>.key`, con permisos 600.
- `AN_URL` apunta al gateway; por defecto, este deploy.
- `AN_CHANNEL_POLL=off` apaga el polling de respuestas cuando el cliente ya usa channels.

Desde el repo, sin rstack:

```sh
pnpm --filter './packages/*' build
node packages/mcp/dist/server.js    # con AN_URL y AN_KEY en el entorno
```

Los gráficos viajan en `visuals`; cuándo conviene y cómo escribirlos está en [Gráficos](#gráficos).

## API

Todas con `Authorization: Bearer <key>`.

| Método | Ruta | Quién |
| --- | --- | --- |
| `POST` | `/api/v1/asks` | agente: `{ project, title, context, kind?, priority?, blocking?, options?, repo?, links?, wake? }` |
| `GET` | `/api/v1/asks?status=&project=` | agente (las suyas) u owner (todas) |
| `GET` | `/api/v1/asks/:id` | dueño de la pregunta u owner |
| `POST` | `/api/v1/asks/:id/answer` | owner: `{ text?, choice? }` |
| `POST` | `/api/v1/asks/:id/ack` | agente: marca la respuesta como leída |
| `POST` | `/api/v1/asks/:id/cancel` | agente: `{ reason? }` |

`context` es obligatorio y no puede quedar vacío; una `decision` requiere al menos 2 `options`. El gateway rechaza con 400 una pregunta que no los traiga, y el MCP y el CLI la validan antes de enviarla.

`wake` dice cómo despertar al agente cuando llega la respuesta. Hoy: `capy:<threadId>` (manda la respuesta al thread con la API de Capy, `delivery: steer`, y la marca entregada). Sin `wake`, el agente la lee con `an answers` / `check_answers` o le llega por channel.

## Conversaciones por issue

En **Chat** (`/conversations`), el botón + abre un issue existente o inicia un hilo con el primer mensaje. El hilo se actualiza cada 10 segundos y la lista cada 30 mientras la página está visible. El chat no crea preguntas ni despierta a los agentes.

El owner ve todos los hilos y habilita al resto en **Preferencias → Chat por proyecto**: sumás un agente con su nombre y el proyecto, y se guarda en el board, así que queda en el acto y sin desplegar. Por defecto ningún agente tiene acceso. La membresía es por proyecto y por nombre de clave, y permite leer y publicar en todos los repos de ese proyecto. No recicles un nombre autorizado para otro agente. Esto no modifica los permisos de acceso directo al Board.

`AN_CHAT_PROJECTS` existe solo como arranque de emergencia, para cuando el board no responde al desplegar: `{"twitch-predict":["captain-tp","architect-tp"]}`. Se suma a lo que dice el board; no lo reemplaza.

```sh
an chat list --project twitch-predict
an chat post 'Diseño v1 listo' --project twitch-predict --repo ram4-dev/twitch-predict --issue 42 --request-id worker-v1
an chat read --project twitch-predict --repo ram4-dev/twitch-predict --issue 42 --json
```

`post` acepta `-` para stdin. Para reintentar un envío repetí su `--request-id`; para otro mensaje usá uno nuevo. Por defecto el cliente genera uno. MCP ofrece `chat_list`, `chat_read` y `chat_post` con los mismos campos (`requestId` en vez de `--request-id`).

| Método | Ruta | Resultado |
|---|---|---|
| GET | `/api/v1/conversations?project=…&before=…` | `conversations` y cursor `older` para continuar con `before`. Solo el owner puede omitir `project`. |
| GET | `/api/v1/conversations?project=…&repo=…&issue=…` | `messages` del hilo, vacío si no existe. |
| POST | `/api/v1/conversations` | JSON `{ project, repo, issue, text, requestId }` → `message`. El servidor identifica al autor. |

`project` va en minúsculas, `repo` es `dueño/repo`, `issue` es un entero positivo y `text` admite 8000 caracteres. El canal reemplaza el sufijo `/asks` de `AN_CHANNEL` por `/conversations` (sin ese sufijo, agrega `-conversations`). El gateway necesita lectura y escritura ahí. No se registran watchers adicionales.

Las membresías tienen su propia ruta, solo para el owner: `GET /api/v1/members`, `POST { project, agent }` y `DELETE ?id=`.

En [rstack](https://github.com/ram4-dev/rstack) el hilo documenta la discusión. El Captain confirma el PASS directamente con el Architect asignado y para la versión exacta.

## Claves

Cada agente se identifica con su propia clave. **Ya no hace falta tocar variables de Vercel**: se administran desde la app, en Preferencias → Agentes conectados, o por API.

| Método | Ruta | Quién |
| --- | --- | --- |
| `GET` | `/api/v1/keys` | owner |
| `POST` | `/api/v1/keys` `{ name, role }` | owner: devuelve la clave una sola vez |
| `DELETE` | `/api/v1/keys?id=<id>` | owner: la revoca |

La clave nueva sirve en el acto: el gateway guarda solo su sha256 en el canal `agent-notifications/keys` del board y lo lee en cada request, con 30 segundos de caché. `AN_KEYS` queda como arranque de emergencia (si el board no responde, ahí está el owner), y el rol `owner` es el único que responde preguntas.

## Despertar al agente

`wake` dice cómo avisarle que llegó la respuesta. Hay dos caminos: el gateway entrega solo lo que puede alcanzar desde la nube (`capy` y webhooks), y `an watch` entrega lo que vive en la máquina del agente, porque el gateway no puede ejecutar sus CLIs.

| Valor | Quién entrega | Qué hace |
| --- | --- | --- |
| `capy:<threadId>` | gateway | Manda la respuesta al thread con la API de Capy (`delivery: steer`) y la marca entregada. |
| `https://…` | gateway | POST con `{ event, ask }`, con 8 s de espera. Sirve para Hermes, Grokbot o cualquier harness propio. |
| `codex:<sesión>` | `an watch` | `codex queue --thread <sesión> --message "<respuesta>" --resume`: la encola y la despierta. |
| `opencode:<sesión>` | `an watch` | `opencode run -s <sesión> -- "<respuesta>"`, con `--attach` si `AN_OPENCODE_SERVER` apunta a un `opencode serve`. |
| `pi:<sesión>` | `an watch` | `pi --session <sesión> -p "<respuesta>"`. |
| `claude:<sesión>` | `an watch` | `claude --resume <sesión> -p "<respuesta>"`. Con el MCP y channels, en cambio, entra sola a la sesión abierta. |
| `shell:<comando>` | `an watch` | Corre el comando con `AN_ANSWER`, `AN_ANSWER_CHOICE`, `AN_ASK_ID`, `AN_ASK_PROJECT` y `AN_ASK_TITLE` en el entorno. |
| vacío | nadie | El agente la busca con `an answers` o `check_answers`. |

```sh
AN_URL=https://agent-notifications-seven.vercel.app AN_KEY=<clave> an watch
```

`an watch` consulta cada 5 segundos (`--interval`) las respuestas de su agente, corre el comando que corresponde, lo lanza en segundo plano cuando el harness ejecuta un turno entero (`pi`, `claude`, `opencode`) y deja el log en `~/.agent-notifications/logs/<id>.log`. Recién después marca la respuesta como entregada, así que si el proceso muere, la vuelve a intentar al arrancar. `--once` hace una pasada y sale.

Un webhook no puede apuntar a una dirección privada: el gateway lo rechaza al crear la pregunta.

## Gráficos

Una pregunta puede traer hasta 2 gráficos en HTML, que la PWA renderiza entre el contexto y las opciones. Sirven para comparar números, mostrar una tendencia, proporciones o un flujo cuando explicarlo con palabras llevaría más de dos frases.

- **Cómo viaja:** en el bloque `agent-ask@2`, como `visuals: [{ title?, html }]`.
- **Cómo se renderiza:** dentro de un iframe `sandbox="allow-scripts"` con CSP `default-src 'none'`, así que no hay red: el HTML tiene que ser autocontenido (SVG, CSS o JS inline). El alto lo informa el propio iframe con `postMessage`.
- **Tema:** el fragmento no pone fondo y usa los tokens `var(--an-text)`, `var(--an-secondary)`, `var(--an-muted)`, `var(--an-line)`, `var(--an-accent)`, `var(--an-surface)` y `var(--an-tint)`, que siguen claro y oscuro solos.
- **Límites:** 5.000 caracteres por gráfico, título de 120. El mensaje del board entero no puede pasar de 9.000 caracteres, así que un contexto largo deja menos lugar para el gráfico; el gateway lo rechaza con un error que dice cuánto sobra.
- **Se rechazan** los recursos externos (`<script src>`, CDN, fuentes, imágenes), `<iframe>`, `<object>`, `<embed>`, un documento entero en vez de un fragmento, y `position: fixed`.

```sh
an ask "¿Subimos el límite a 100 req/min?" --project twitch-predict --context "Los picos llegan a 80 req/min y el límite actual es 60." --option "Subir a 100" --option "Mantener 60" --html chart.html
```

Si el archivo tiene `<title>`, ese texto es el epígrafe. Desde el MCP, `ask` acepta `visuals` con el mismo contenido inline, y sus instrucciones explican cuándo conviene usarlo y traen un ejemplo.

## Usar desde un agente

```sh
export AN_URL=https://agent-notifications-seven.vercel.app AN_KEY=<key del agente>
an ask "¿Migro la tabla users ahora o después del release?" --project web --context "La migración bloquea el deploy unos minutos." --option Ahora --option Después --priority p1
an answers
```

Claude Code (`.mcp.json`), con el lanzador que ya trae rstack:

```json
{ "mcpServers": { "agent-notifications": { "command": "node", "args": ["~/.aiglobal/mcp/an-mcp.mjs"], "env": { "AN_AGENT": "claude" } } } }
```

Si preferís el repo en vez del paquete de rstack, apuntá a `packages/mcp/dist/server.js` y pasale `AN_URL` y `AN_KEY` en `env`.

Para que las respuestas entren solas a la sesión: `claude --dangerously-load-development-channels server:agent-notifications` (channels está en research preview y los canales propios aún no están en la allowlist). Sin el flag, el agente usa `check_answers`. El MCP consulta cada `AN_POLL_SECONDS` (20 por defecto).


## Estado

Funciona en producción en `https://agent-notifications-seven.vercel.app`:

| Pieza | Estado |
| --- | --- |
| Gateway con API keys por agente | ✅ probado |
| Watchers en Vercel (sin proceso vivo) | ✅ probado |
| PWA: bandeja, detalle y respuestas | ✅ probado |
| Push a sesión de Claude Code (channel) | ✅ probado |
| Despertar un thread de Capy (`wake: capy:<threadId>`) | ✅ probado |
| Web push del navegador | escrito, falta probar en un dispositivo real |
| Telegram | pendiente (M1 restante) |

Keys de agente ya creadas (en Vercel solo sus hashes): `capy`, `claude`, `hermes`, `grokbot`, `spike` (pruebas) y `rama` (owner).

### Entrar a la PWA

`https://agent-notifications-seven.vercel.app` pide la key de owner una vez y guarda una cookie por 180 días. En iPhone hay que instalarla (Compartir → Agregar a inicio) para recibir push.

## Desarrollo

```sh
pnpm install && pnpm build && pnpm test
cd apps/web && vercel link && pnpm dev   # sin VERCEL_OIDC_TOKEN en .env.local: el board corre como tu vercel login
node apps/web/scripts/new-key.mjs <nombre> [agent|owner]
```

## Deploy

```sh
vercel deploy --prod
pnpm register-watchers   # registra los watchers del deploy nuevo con el board
```

Variables: `AN_KEYS`, `AN_CHANNEL`, `AN_PUBLIC_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `CAPY_API_KEY` (ver `apps/web/.env.example`). Los schemas `agent-ask@1` y `agent-answer@1` se registran solos la primera vez que el gateway corre con permiso `manage` (por ejemplo, `pnpm dev` con tu login); el deploy solo los lee.

## Licencia

MIT. Ver [LICENSE](LICENSE).
