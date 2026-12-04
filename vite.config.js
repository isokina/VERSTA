import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Emits classic non-CORS <script defer> and <link rel="stylesheet"> tags and
 * copies /vendor into /dist/vendor so both GitHub Pages (root static files)
 * and AI Studio / local Express (dist/) work seamlessly.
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
    closeBundle() {
      const srcVendor = path.join(__dirname, 'vendor');
      const dstVendor = path.join(__dirname, 'dist', 'vendor');
      if (fs.existsSync(srcVendor)) {
        fs.cpSync(srcVendor, dstVendor, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [classicBundleHtmlPlugin()],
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
