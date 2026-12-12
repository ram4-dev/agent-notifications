import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Agent Inbox',
    short_name: 'Agent Inbox',
    description: 'Preguntas de tus agentes',
    start_url: '/',
    display: 'standalone',
    background_color: '#151519',
    theme_color: '#151519',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
