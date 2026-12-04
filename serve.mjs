import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const base=fileURLToPath(new URL('./dist/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.svg':'image/svg+xml','.ttf':'font/ttf','.txt':'text/plain'};
const server=createServer(async(req,res)=>{
 try{
   const url=new URL(req.url,'http://localhost'),name=decodeURIComponent(url.pathname),file=path.resolve(base,'.'+(name==='/'?'/index.html':name));
   if(!file.startsWith(base)||!(await stat(file)).isFile()){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});createReadStream(file).pipe(res);
 }catch{res.writeHead(404).end();}
});
server.listen(Number(process.env.PORT||0),'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+server.address().port));
