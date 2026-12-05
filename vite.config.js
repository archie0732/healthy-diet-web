/* global process */

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { execSync } from 'child_process'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { loadEnv } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const readPackageVersion = () => {
  try {
    return JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version || '0.0.0'
  } catch {
    return '0.0.0'
  }
}

// Vercel exposes the deployed commit through VERCEL_GIT_*; locally we fall back to git.
const readGitValue = (envValue, gitArgs) => {
  const fromEnv = (envValue || '').trim()
  if (fromEnv) return fromEnv

  try {
    return execSync(`git ${gitArgs}`, { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    return ''
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = (env.VITE_API_BASE || '').trim().replace(/\/+$/, '')

  return {
    define: {
      __APP_VERSION__: JSON.stringify(readPackageVersion()),
      __APP_COMMIT_SHA__: JSON.stringify(readGitValue(env.VERCEL_GIT_COMMIT_SHA, 'rev-parse HEAD')),
      __APP_COMMIT_REF__: JSON.stringify(readGitValue(env.VERCEL_GIT_COMMIT_REF, 'rev-parse --abbrev-ref HEAD')),
      __APP_COMMIT_MESSAGE__: JSON.stringify(readGitValue(env.VERCEL_GIT_COMMIT_MESSAGE, 'log -1 --pretty=%s')),
      __APP_BUILD_TIME__: JSON.stringify(new Date().toISOString()),
      __APP_GITHUB_REPO__: JSON.stringify(
        (env.VITE_GITHUB_REPO || 'archie0732/healthy-diet-web').trim(),
      ),
    },
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") }
    },
    server: proxyTarget ? {
      proxy: {
        '/api/auth': {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (requestPath) => requestPath.replace(/^\/api/, ''),
        },
        '/api/': {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (requestPath) => requestPath.startsWith('/api/admin/')
            ? requestPath.replace(/^\/api\/admin/, '/admin')
            : requestPath,
        },
        '/openapi.yml': {
          target: proxyTarget,
          changeOrigin: true,
        }
      }
    } : undefined,
  }
})
