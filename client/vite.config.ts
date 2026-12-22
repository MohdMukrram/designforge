import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig(({ mode }) => {
  // Load server/.env, root .env, and client/.env so PORT / CLIENT_PORT stay synchronized across server & client
  const serverEnv = loadEnv(mode, path.resolve(__dirname, '../server'), '');
  const rootEnv = loadEnv(mode, path.resolve(__dirname, '..'), '');
  const clientEnv = loadEnv(mode, __dirname, '');
  const env = { ...serverEnv, ...rootEnv, ...clientEnv, ...process.env };

  const backendPort = env.PORT || '4000';
  const clientPort = Number(env.CLIENT_PORT || env.VITE_PORT || 5173);
  const proxyTarget = (env.VITE_DEV_PROXY_TARGET || `http://localhost:${backendPort}`).replace(/\/$/, '');

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: clientPort,
      strictPort: true, // Fail loudly instead of silently shifting to 5174 and spawning duplicate tabs
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
        },
        '/socket.io': {
          target: proxyTarget,
          ws: true,
        },
      },
    },
    build: {
      chunkSizeWarningLimit: 1800,
    },
  };
});
