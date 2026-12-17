/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // A branch preview must never silently inherit a production workspace.
  env: {
    NEXT_PUBLIC_4CHGM_API_BASE: (process.env.VERCEL_ENV === 'preview'
      ? process.env.NEXT_PUBLIC_PREVIEW_API_URL
      : process.env.NEXT_PUBLIC_API_URL) || '',
  },
  poweredByHeader: false,
  // Vercel auto-detects Next.js — no `output: 'standalone'` needed
  webpack: (config, { dev }) => {
    // On Windows + OneDrive/antivirus, webpack's persistent disk cache can fail
    // its atomic rename (ENOENT *.pack.gz_). Use in-memory cache in dev to avoid it.
    if (dev) {
      config.cache = { type: 'memory' };
    }
    return config;
  },
};

module.exports = nextConfig;
