'use server'

import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { PushSubscription } from 'web-push'
import { answerAsk } from '@/lib/asks'
import { callerOfKey } from '@/lib/auth'
import { removeSubscription, saveSubscription } from '@/lib/push'
import { COOKIE, requireOwner } from '@/lib/session'

export async function login(_: unknown, form: FormData): Promise<{ error?: string }> {
  const key = String(form.get('key') ?? '').trim()
  if ((await callerOfKey(key))?.role !== 'owner') return { error: 'Esa clave no es la de owner.' }
  const https = (await headers()).get('x-forwarded-proto') === 'https'
  ;(await cookies()).set(COOKIE, key, { httpOnly: true, secure: https, sameSite: 'lax', path: '/', maxAge: 180 * 86400 })
  redirect('/')
}

export async function logout(): Promise<void> {
  ;(await cookies()).delete(COOKIE)
  redirect('/login')
}

export async function answer(_: unknown, form: FormData): Promise<{ error?: string }> {
  const caller = await requireOwner()
  const id = String(form.get('id') ?? '')
  const choice = String(form.get('choice') ?? '') || undefined
  const text = String(form.get('text') ?? '').trim() || undefined
  try {
    await answerAsk(caller, id, { text: choice && text ? `${choice}. ${text}` : text, choice })
  } catch (error) {
    return { error: (error as Error).message }
  }
  redirect('/?respondida=1')
}

export async function subscribe(subscription: PushSubscription): Promise<void> {
  await requireOwner()
  await saveSubscription(subscription)
}

export async function unsubscribe(endpoint: string): Promise<void> {
  await requireOwner()
  await removeSubscription(endpoint)
}
