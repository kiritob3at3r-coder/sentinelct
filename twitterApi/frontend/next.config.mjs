/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [
      { source: '/v1/:path*', destination: 'http://localhost:3200/v1/:path*' },
      { source: '/api/:path*', destination: 'http://localhost:3200/api/:path*' },
      { source: '/auth/:path*', destination: 'http://localhost:3200/auth/:path*' },
      { source: '/admin/:path*', destination: 'http://localhost:3200/admin/:path*' },
      { source: '/articles/:path*', destination: 'http://localhost:3200/articles/:path*' },
    ];
  },
};

export default nextConfig;
