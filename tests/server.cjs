const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg'};
const allowedDirs = new Set(['imagens','sons','interface']);
const allowedFiles = new Set(['index.html','estilo.css','frontline-cenarios.js','frontline-montarias.js','frontline-vfx.js','jogo.js']);
http.createServer((req,res)=>{
  try {
    let name = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).replace(/^\/+/, '') || 'index.html';
    if (!['GET','HEAD'].includes(req.method) || name.includes('\\') || name.split('/').some(x=>x==='..'||x.startsWith('.')) || !(allowedFiles.has(name)||allowedDirs.has(name.split('/')[0]))) throw Error();
    const target = fs.realpathSync(path.join(root,name));
    if(!target.startsWith(root+path.sep)||!fs.statSync(target).isFile()) throw Error();
    res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'});
    if(req.method==='HEAD') return res.end();
    fs.createReadStream(target).pipe(res);
  } catch {res.writeHead(404);res.end();}
}).listen(4173,'127.0.0.1',()=>console.log('Runtime local isolado em 4173'));
