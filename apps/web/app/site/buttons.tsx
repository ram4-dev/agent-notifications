'use client'

import { ArrowUpRight, LoaderCircle } from 'lucide-react'
import { useFormStatus } from 'react-dom'
import { requestHosting } from './interest-action'
import s from './site.module.css'

function Submit() {
  const { pending } = useFormStatus()
  return <button className={s.cta} disabled={pending}>
    Me interesa el hosting {pending ? <LoaderCircle className="spin" size={17}/> : <ArrowUpRight size={17}/>}
  </button>
}

export function HostingButton() {
  return <form action={requestHosting}><Submit/></form>
}
