import {gameService} from '../lib/game-service.js';
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  if(req.method!=='POST'){res.statusCode=405;return res.end(JSON.stringify({error:'Используйте POST.'}));}
  let input;
  try{input=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch{res.statusCode=400;return res.end(JSON.stringify({error:'Некорректный запрос.'}));}
  const result=await gameService(input);
  res.statusCode=result.status;res.end(JSON.stringify(result.body));
}
