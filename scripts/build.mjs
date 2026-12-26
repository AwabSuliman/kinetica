import {build} from 'esbuild';
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
await build({entryPoints:['src/main.jsx'],bundle:true,format:'esm',outfile:'dist/app.js',minify:true,sourcemap:true,jsx:'automatic',define:{'process.env.NODE_ENV':JSON.stringify('production')}});
await copyFile('index.html','dist/index.html');
const [html,js,css]=await Promise.all(['index.html','dist/app.js','dist/app.css'].map(f=>readFile(f,'utf8')));
const standalone=html.replace('<link rel="stylesheet" href="/app.css"/>',()=>'<style>'+css+'</style>').replace('<script type="module" src="/app.js"></script>',()=>'<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>');
await writeFile('dist/preview.html',standalone);
