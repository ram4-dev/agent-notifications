'use server'

import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { recordInterest } from '@/lib/interest'
import { owner } from '@/lib/session'

export async function requestHosting() {
  const jar = await cookies()
  const name = 'an_interest'
  if (!jar.has(name) && !(await owner())) {
    try {
      await recordInterest(randomUUID())
      jar.set(name, '1', {
        httpOnly: true, secure: process.env.VERCEL === '1', sameSite: 'lax', path: '/', maxAge: 365 * 86400,
      })
    } catch {
      console.error('[hosting] No se pudo registrar el interés')
      redirect('/hosting?reintentar=1')
    }
  }
  redirect('/hosting')
}
