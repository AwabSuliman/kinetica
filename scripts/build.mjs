import {build} from 'esbuild';
import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await build({entryPoints:['src/main.jsx'],bundle:true,format:'esm',outfile:'dist/app.js',minify:process.argv.includes('--minify'),sourcemap:true,jsx:'automatic',define:{'process.env.NODE_ENV':JSON.stringify('production')}});
await copyFile('index.html','dist/index.html');
