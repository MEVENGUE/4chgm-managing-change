// Run with node scripts/check-api-config.cjs. No requests or credentials needed.
const assert = require('node:assert/strict')
const configPath = require.resolve('../next.config.js')

function check(variables, expected) {
  for (const key of ['VERCEL_ENV', 'CHGM_API_URL', 'NEXT_PUBLIC_API_URL', 'NEXT_PUBLIC_PREVIEW_API_URL']) {
    delete process.env[key]
  }
  Object.assign(process.env, variables)
  delete require.cache[configPath]
  const { env } = require(configPath)
  assert.equal(env.CHGM_GATEWAY_BASE, expected)
  assert.equal(env.NEXT_PUBLIC_4CHGM_CONNECTED, expected ? '1' : '0')
}

const server = 'https://api.example.test'
const legacy = 'https://old.example.test'
const staging = 'https://staging.example.test'
const common = { CHGM_API_URL: ' ' + server + '/ ', NEXT_PUBLIC_API_URL: legacy }
check({}, '')
check({ NEXT_PUBLIC_API_URL: legacy }, legacy)
check({ VERCEL_ENV: 'production', ...common }, server)
check({ VERCEL_ENV: 'preview', ...common }, '')
check({ VERCEL_ENV: 'preview', ...common, NEXT_PUBLIC_PREVIEW_API_URL: staging }, staging)
console.log('API configuration OK (5 scenarios)')
