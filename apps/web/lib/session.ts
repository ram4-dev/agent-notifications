import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { callerOfKey, type Caller } from './auth'

export const COOKIE = 'an_owner'

export async function owner(): Promise<Caller | null> {
  const caller = await callerOfKey((await cookies()).get(COOKIE)?.value)
  return caller?.role === 'owner' ? caller : null
}

export async function requireOwner(): Promise<Caller> {
  const caller = await owner()
  if (!caller) redirect('/login')
  return caller
}
