import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// One self-contained index.html: it can be hosted anywhere or opened by double-click.
export default defineConfig({ base: './', build: { outDir: 'docs' }, plugins: [react(), viteSingleFile()] })
