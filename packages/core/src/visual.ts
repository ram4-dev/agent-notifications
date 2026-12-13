export interface Visual {
  title?: string
  html: string
}

export const VISUAL_LIMITS = { max: 2, html: 5000, title: 120 } as const

export const VISUAL_CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:"

export const VISUAL_BASE_CSS = `:root{color-scheme:light dark;--an-text:light-dark(#1c1b25,#f4f3fb);--an-secondary:light-dark(#50505e,#c0bfcb);--an-muted:light-dark(#6c6c7b,#a4a4b2);--an-line:light-dark(#e6e6ec,#303039);--an-accent:light-dark(#6244d8,#b6a4ff);--an-surface:light-dark(#ffffff,#1b1b20);--an-tint:light-dark(#f2efff,#2c2642)}
html,body{margin:0;padding:0;background:transparent;color:var(--an-text);font:13px/1.45 'Geist Variable',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden}
body{padding:0 14px 14px;display:flow-root}
svg{max-width:100%}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{text-align:left;padding:4px 6px;border-bottom:1px solid var(--an-line)}
th{color:var(--an-muted);font-weight:550}`

const VISUAL_RESIZE = `(function(){var b=document.body;function post(){parent.postMessage({an:'visual',height:Math.ceil(b.getBoundingClientRect().height)+1},'*')}try{new ResizeObserver(post).observe(b)}catch(e){}addEventListener('load',post);addEventListener('resize',post);post();setTimeout(post,140);setTimeout(post,600)})()`

export class VisualError extends Error {}

export function buildVisualDoc(html: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${VISUAL_CSP}"><style>${VISUAL_BASE_CSS}</style></head><body>${html}<script>${VISUAL_RESIZE}</script></body></html>`
}

const EXTERNAL = /(?:src|href)\s*=\s*["']?\s*(?:https?:)?\/\//i

export function visualProblem(html: string): string | undefined {
  if (EXTERNAL.test(html)) return 'no puede cargar nada de afuera: sin <script src>, sin CDN, sin fuentes ni imágenes externas'
  if (/<iframe|<object|<embed/i.test(html)) return 'no puede incluir <iframe>, <object> ni <embed>'
  if (/<\/?(?:html|head|body)\b/i.test(html)) return 'va solo el fragmento: sin <html>, <head> ni <body>'
  if (/position\s*:\s*fixed/i.test(html)) return 'no uses position: fixed; el alto lo define el contenido'
  return undefined
}

export function parseVisuals(value: unknown): Visual[] {
  if (value === undefined || value === null || value === '') return []
  if (!Array.isArray(value)) throw new VisualError('visuals must be a list')
  if (value.length > VISUAL_LIMITS.max) throw new VisualError(`visuals has more than ${VISUAL_LIMITS.max} items`)
  return value.map((item, i) => {
    if (!item || typeof item !== 'object') throw new VisualError(`visuals[${i}] must be an object with html`)
    const { html, title } = item as { html?: unknown; title?: unknown }
    if (typeof html !== 'string' || !html.trim()) throw new VisualError(`visuals[${i}].html is required`)
    if (html.length > VISUAL_LIMITS.html) throw new VisualError(`visuals[${i}].html is longer than ${VISUAL_LIMITS.html} characters`)
    const problem = visualProblem(html)
    if (problem) throw new VisualError(`visuals[${i}].html ${problem}`)
    if (title !== undefined && title !== null && title !== '') {
      if (typeof title !== 'string') throw new VisualError(`visuals[${i}].title must be a string`)
      if (title.length > VISUAL_LIMITS.title) throw new VisualError(`visuals[${i}].title is longer than ${VISUAL_LIMITS.title} characters`)
      return { title: title.trim(), html: html.trim() }
    }
    return { html: html.trim() }
  })
}
