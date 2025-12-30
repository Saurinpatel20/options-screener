/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: true,
  },
  // Enable standalone output for Docker
  output: 'standalone',
};

module.exports = nextConfig;
