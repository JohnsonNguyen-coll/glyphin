/** @type {import('next').NextConfig} */
const config = {
  async redirects() {
    return [
      { source: '/app', destination: '/app/feed', permanent: false },
      {
        source: '/:section(feed|research|tasks|reports|analysts|analyst|story|settings|design-system)/:path*',
        destination: '/app/:section/:path*',
        permanent: true,
      },
    ]
  },
}

export default config
