import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {gameService} from './lib/game-service.js';
const root=resolve('public');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.woff':'font/woff','.txt':'text/plain; charset=utf-8'};
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/game'){
    if(req.method!=='POST'){res.writeHead(405);return res.end();}
    try{
      let body='';
      for await(const chunk of req){body+=chunk;if(body.length>10000)throw Error('Request too large');}
      const result=await gameService(JSON.parse(body));
      res.writeHead(result.status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});return res.end(JSON.stringify(result.body));
    }catch{res.writeHead(400);return res.end('{"error":"Некорректный запрос."}');}
  }
  const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+'/')){res.writeHead(403);return res.end();}
  try{const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream'});res.end(data);}
  catch{res.writeHead(404);res.end('Not found');}
});
server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('http://localhost:'+server.address().port));
