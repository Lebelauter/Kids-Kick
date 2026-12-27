import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({ root: 'pad', plugins: [viteSingleFile()], build: { target: 'es2022', outDir: '../seite/pad' } });
