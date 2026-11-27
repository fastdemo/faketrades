import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

import { cloudflare } from "@cloudflare/vite-plugin";

// GitHub Pages project site: https://fastdemo.github.io/faketrades/
// Cloudflare Worker serves from domain root with SPA fallback instead.
const base = process.env.CF_WORKER === "1" ? "/" : "/faketrades/";

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), cloudflare()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});