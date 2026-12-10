import type { Ask } from '@agent-notifications/core'

const RANK = { p0: 0, p1: 1, p2: 2, p3: 3 } as const

export function byUrgency(a: Ask, b: Ask): number {
  return Number(b.blocking) - Number(a.blocking) || RANK[a.priority] - RANK[b.priority] || a.createdAt.localeCompare(b.createdAt)
}

export function projectHue(project: string): number {
  let h = 0
  for (const c of project) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h % 360
}

export function ago(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
  if (s < 60) return 'recién'
  if (s < 3600) return `hace ${Math.round(s / 60)} min`
  if (s < 86400) return `hace ${Math.round(s / 3600)} h`
  return `hace ${Math.round(s / 86400)} d`
}
