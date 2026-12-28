import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base './' keeps asset paths working on GitHub Pages (project subpath or custom domain)
export default defineConfig({
  base: './',
  plugins: [react()],
});
