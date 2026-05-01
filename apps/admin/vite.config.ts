import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@amana/core': resolve(__dirname, '../../packages/core/src'),
      '@amana/ui': resolve(__dirname, '../../packages/ui/src'),
    },
  },
  server: { port: 3002, host: true },
  build: { outDir: 'dist', sourcemap: true },
});
