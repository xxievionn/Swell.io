// builds src-signin/signin.ts -> dist/signin.js (used by the game on GitHub Pages for online accounts)
import {build} from 'vite';
await build({logLevel: 'error', configFile: false, build: {outDir: 'dist', emptyOutDir: false, target: 'es2020', minify: true, copyPublicDir: false, lib: {entry: 'src-signin/signin.ts', formats: ['iife'], name: 'SwellSignInFile', fileName: () => 'signin.js'}}});
