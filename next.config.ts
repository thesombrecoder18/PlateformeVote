import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin()

const config: NextConfig = {
  distDir: process.env.PLATEFORMEVOTE_PREVIEW === '1' ? '.next-preview' : '.next',
  typedRoutes: true,
  // Keep the install manifest in the document head for browser discovery.
  htmlLimitedBots: /.*/,
  experimental: {
    serverActions: { bodySizeLimit: '2mb' },
  },
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ]
  },
}

export default withNextIntl(config)
