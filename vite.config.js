import { defineConfig } from 'vite';

/**
 * Emits classic non-CORS <script defer> and <link rel="stylesheet"> tags so
 * preview iframes with partitioned auth cookies always load JS & CSS reliably
 * without CORS module-script or HMR runtime failures.
 */
function classicBundleHtmlPlugin() {
  return {
    name: 'versta-classic-html',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace(/<script\s+type="module"\s+crossorigin\s+src="([^"]+)"\s*><\/script>/g, '<script defer src="$1"></script>')
        .replace(/<link\s+rel="stylesheet"\s+crossorigin\s+href="([^"]+)"\s*\/?>/g, '<link rel="stylesheet" href="$1">')
        .replace(/<link\s+rel="modulepreload"[^>]*>/g, '');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [classicBundleHtmlPlugin()],
  optimizeDeps: {
    include: ['leaflet'],
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    hmr: false,
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'assets/versta-[hash].js',
        assetFileNames: 'assets/versta-[hash][extname]',
      },
    },
  },
});
