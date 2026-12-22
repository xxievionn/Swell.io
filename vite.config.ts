import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';
// `npm run build` -> dist/index.html, one self-contained file (works from a link, or opened from disk)
export default defineConfig({
  plugins: [viteSingleFile()],
  build: {target: 'es2022', minify: false, chunkSizeWarningLimit: 4000, assetsInlineLimit: 1e8},
});
