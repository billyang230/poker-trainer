import { defineConfig } from 'vite';

/**
 * 純靜態網站。root 由 `vite web` 指定為 web/。
 * base './'：產物用相對路徑，可掛在 GitHub Pages 子路徑。
 */
export default defineConfig({
  base: './',
  server: { fs: { allow: ['..'] } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
});
