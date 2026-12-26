import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const build=spawnSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit'});if(build.status!==0)process.exit(1);
const port=Number(process.env.PORT||4173);
const files={'/':['index.html','text/html'],'/index.html':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/app.css':['app.css','text/css'],'/app.js.map':['app.js.map','application/json'],'/app.css.map':['app.css.map','application/json']};
createServer(async(req,res)=>{const item=files[new URL(req.url,'http://localhost').pathname];if(!item){res.writeHead(404).end();return;}try{res.writeHead(200,{'Content-Type':item[1],'Cache-Control':'no-store'}).end(await readFile('dist/'+item[0]));}catch{res.writeHead(404).end();}}).listen(port,'127.0.0.1',()=>console.log('Kinetica: http://localhost:'+port));
