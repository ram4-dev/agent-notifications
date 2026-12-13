import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import '@fontsource-variable/geist'
import './globals.css'

export const metadata: Metadata = {
  title: 'Agent Inbox',
  description: 'Recibí las preguntas de tus agentes de IA en una bandeja, compará opciones y respondé desde el celular. Conexión por MCP, CLI o API.',
  appleWebApp: { capable: true, title: 'Agent inbox', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafc' },
    { media: '(prefers-color-scheme: dark)', color: '#151519' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
