import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({mode}) => ({
  plugins: [react()],
  base: mode === 'pages' ? '/PULSE/' : '/',
  // The public preview must not load local .env files or inline VITE_* values.
  envDir: mode === 'pages' ? false : undefined,
  envPrefix: mode === 'pages' ? [] : 'VITE_',
  server: {port: 5173, host: '127.0.0.1', proxy: {'/api/v1': 'http://localhost:8000', '/health': 'http://localhost:8000'}},
  build: {sourcemap: false, rollupOptions: {output: {manualChunks: {charts: ['recharts']}}}},
}));
