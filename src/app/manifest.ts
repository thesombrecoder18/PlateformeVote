import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'PlateformeVote',
    short_name: 'PlateformeVote',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f9f7f0',
    theme_color: '#153a2b',
    icons: [
      { src: '/icons/pv-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/pv-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/pv-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
