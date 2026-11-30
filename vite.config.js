import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' permite publicar el sitio en cualquier hosting estático (GitLab Pages, Netlify, etc.),
// incluso si queda dentro de una subcarpeta.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
  },
});
