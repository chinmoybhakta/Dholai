import {DatabaseSync} from 'node:sqlite'
import http from 'node:http'
import app from './dist/server/index.js'
import fs from 'node:fs'
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
const DB={prepare:q=>({bind:(...args)=>({run:()=>({meta:db.prepare(q).run(...args)}),first:()=>db.prepare(q).get(...args)||null})})}
http.createServer(async(req,res)=>{
try{let body='';for await(let chunk of req)body+=chunk
let r=await app.fetch({method:req.method,url:'http://localhost'+req.url,json:()=>JSON.parse(body)},{DB})
res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch{res.writeHead(400);res.end()}
}).listen(Number(process.env.PORT||process.argv[process.argv.indexOf('--port')+1])||5173,'0.0.0.0')
