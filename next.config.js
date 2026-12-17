// Resolve the target once so the browser, middleware and gateway agree.
// Preview builds must never fall back to a production workspace.
const apiBase = (process.env.VERCEL_ENV === 'preview'
  ? process.env.NEXT_PUBLIC_PREVIEW_API_URL
  : process.env.CHGM_API_URL?.trim() || process.env.NEXT_PUBLIC_API_URL
)?.trim().replace(/\/+$/, '') || ''

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_4CHGM_CONNECTED: apiBase ? '1' : '0',
    CHGM_GATEWAY_BASE: apiBase,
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
