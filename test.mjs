import {DatabaseSync} from 'node:sqlite'
import http from 'node:http'
import app from './dist/server/index.js'
import fs from 'node:fs'
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
const DB={prepare:q=>({bind:(...args)=>({run:()=>({meta:db.prepare(q).run(...args)}),first:()=>db.prepare(q).get(...args)||null})})}
import vm from 'node:vm'
import assert from 'node:assert/strict'
const html=await (await app.fetch({method:'GET',url:'https://host/'},{DB})).text(),script=html.split('<script>')[1].split('</script>')[0]
let id
function client(){
let el={classList:{toggle(){},remove(){},add(){}},setAttribute(){},children:[],lastChild:{children:[]},style:{},dataset:{},append(){},getContext:()=>new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get: (o,k)=>o[k]||(()=>{})})}
let ctx=vm.createContext({console,Path2D:class{},c:el,ui:{querySelector:()=>el},Image:class{},Audio:class{pause(){}play(){return Promise.resolve()}},clearTimeout,location:{hash:''},crypto,innerWidth:900,innerHeight:500,window:{},performance,document:{createElement:()=>el,addEventListener(){},querySelectorAll:()=>[el,el],getElementById:()=>el},setInterval(){},setTimeout:(fn,n)=>setTimeout(fn,n===8500?80:n>60000?n:4),requestAnimationFrame(){},RTCPeerConnection:class{
iceGatheringState='complete';createDataChannel(){return {}}createOffer(){}createAnswer(){}setRemoteDescription(){}setLocalDescription(){this.localDescription={sdp:'test'}}close(){}},
fetch:async(_,o)=>{let m=JSON.parse(o.body),r=await app.fetch({method:'POST',json:()=>m},{DB});if(m.op==='new')id=(await r.clone().json()).id;return r}})
vm.runInContext(script,ctx);return x=>vm.runInContext(x,ctx)}
const request=async body=>await(await app.fetch({method:'POST',json:()=>body},{DB})).json()
let rooms=await Promise.all(Array.from({length:60},()=>request({op:'new'})))
assert.equal(rooms.filter(r=>r.error==='busy').length,10)
let {id:code,key:secret}=rooms[0],day=Math.floor((Date.now()+21600000)/86400000)
db.exec("INSERT INTO permits VALUES("+day+",9999,'prior',1)")
let results=await Promise.all([1,2].map(round=>request({op:'start',round,code,secret})))
assert.equal(results[0].n,10000);assert.equal(results[1].error,'daily')
assert.equal((await request({op:'new'})).error,'daily')
db.exec('UPDATE permits SET day=day-1')
assert.equal((await request({op:'start',round:2,code,secret})).n,1)
db.exec('UPDATE rooms SET expires=0')
assert.equal((await request({op:'start',round:3,code,secret})).error,'expired')
assert.equal((await request({op:'exchange',code,secret})).error,'expired')
assert.equal((await request({op:'offer',code})).error,'expired')
for(let i=0;i<13;i++)for(let file of ['face','entry','attack','victory','defeat','special_power','entry/effect','special_power/effect']){
 let res=await app.fetch({method:'GET',url:'https://host/'+i+'/'+file},{DB})
 assert.equal(res.status,200);assert((await res.arrayBuffer()).byteLength>1000)
}
console.log('Asset, concurrency, rollover, expiry and quota checks passed')
let a=client(),b=client(),wait=()=>new Promise(r=>setTimeout(r,45))
a('connect(true)');await wait();assert(id);await b('connect(false,"'+id+'")');await wait();await wait()
for(let x of [a,b])assert.equal(x('mode'),'pick')
a('changeArena(3);pick(0)');b('pick(1)');await wait()
for(let x of [a,b])assert.equal(x('mode'),'fight')
a('clock=50;input(32,true);frame(last+200)');await wait()
assert.equal(b('players[1].hp'),86)
assert.equal(b('arena'),3);assert.equal(b('freeze.i'),0);assert.equal(a('clock'),50);a('for(let i=0;i<8;i++)frame(last+100)');await wait();assert.equal(b('freeze'),null);assert(a('clock')<50)
db.exec("UPDATE rooms SET expires="+(Date.now()+90000))
a('clock=0;frame(last+100)');await wait()
for(let x of [a,b]){assert.equal(x('mode'),'over');x('$("rem").onclick()')}
await wait()
for(let x of [a,b]){assert.equal(x('mode'),'fight');assert(x('deadline-Date.now()>298000'));x('home()')}
console.log('Relay, pairing, hit, result and rematch passed',Buffer.byteLength(html))
const sim=client()
for(let i=0;i<13;i++){
 sim('host=true;local=true;start(['+i+',0]);clock=50;players[0].x=400;players[1].x=510;input(4,true)')
 const moves=sim('cast['+i+'].strike')
 for(let [time,name] of moves.beats){
  assert(time>0&&time<moves.duration)
  assert.equal(sim('pose(cast['+i+'],{move:4,at:'+ (moves.duration-time)+'},1).style'),name)
 }
 sim('for(let n=0;n<60;n++){step(.016);fighter(0,0,1,'+i+',1,n*.016,players[0])}')
 assert.equal(sim('players[1].hp'),100-sim('cast['+i+'].jab'))
 sim('input(8,true);step(.1);fighter(0,0,1,'+i+',-1,1,players[0]);home()')
}
console.log('All 13 fighter attack sequences and damage totals passed')
sim(`const buttons={}
document.getElementById=id=>buttons[id]??={dataset:{},style:{},classList:{toggle(){},add(){},remove(){}},setAttribute(){},setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:120,height:120})}
start([0,1]);clock=50
buttons.stick.onpointerdown({pointerId:1,clientX:105,clientY:18})
buttons.b2.onpointerdown({pointerId:2})`)
assert.equal(sim('keys'),2|64|4)
assert(sim('players[0].vy>0&&players[0].move===4'))
sim('buttons.b2.onpointerup({pointerId:2});buttons.stick.onpointermove({pointerId:1,clientX:60,clientY:115})')
assert.equal(sim('keys'),128)
sim('buttons.stick.onpointercancel({pointerId:1})')
assert.equal(sim('keys'),0)
console.log('Simultaneous joystick and jab, diagonal jump, duck and cancellation passed')
let room=await request({op:'new'})
let startRound=round=>request({op:'start',code:room.id,secret:room.key,round})
let expiry=()=>db.prepare('SELECT expires FROM rooms WHERE code=?').get(room.id).expires
let original=expiry()
assert.equal(room.remaining,300000)
await startRound(1)
assert.equal(expiry(),original)
db.prepare('UPDATE rooms SET expires=? WHERE code=?').run(Date.now()+121000,room.id)
assert.equal((await startRound(2)).remaining,300000)
assert(expiry()>Date.now()+299000)
db.prepare('UPDATE rooms SET expires=0 WHERE code=?').run(room.id)
assert.equal((await startRound(3)).error,'expired')
assert.equal(expiry(),0)
sim('start([0,1])')
assert.equal(sim('formatTime(clock)'),'2:00')
sim('frame(last+5000)')
assert.equal(sim('formatTime(clock)'),'2:00')
sim('frame(last+61000)')
assert.equal(sim('formatTime(clock)'),'0:59')
sim('frame(last+59001)')
assert.equal(sim('mode'),'over')
console.log('Renewal, expired rooms, intro and two-minute countdown passed')
for(let side of [0,1])for(let move of [4,8])for(let low of [false,true])for(let crouch of [false,true]){
 const target=1-side
 sim('start([4,4]);clock=120;players[0].x=400;players[1].x=510')
 sim('input(16,true,'+!!target+')')
 if(crouch)sim('input(128,true,'+!!target+')')
 if(low)sim('input(128,true,'+!!side+')')
 sim('input('+move+',true,'+!!side+');input(128,false,'+!!side+');for(let n=0;n<11;n++)step(.016)')
 assert.equal(sim('players['+target+'].hp'),low===crouch?100:move===4?91:88)
 assert.equal(sim('players['+target+'].broken>0'),low!==crouch)
 sim('for(let n=0;n<40;n++)step(.016)')
 assert(sim('players['+target+'].guard'))
}
console.log('Both players passed all 16 guard height and recovery cases')
for(let n=0;n<4;n++)sim('changeArena('+n+');frame(last+16)')
for(let id=0;id<13;id++)for(let side of [0,1]){
 const defender=+!side
 sim('start(['+id+','+id+']);clock=78;players[0].x=410;players[1].x=550;players['+defender+'].guard=true;attack('+side+',32)')
 sim('input(64,true,'+!!defender+');input(4,true,'+!!defender+');input(16,true,'+!!defender+');input(1,true,'+!!defender+');step(.05)')
 assert.equal(sim('players['+defender+'].x'),side?410:550)
 assert.equal(sim('players['+defender+'].guard'),false)
 assert.equal(sim('players['+defender+'].at'),0)
 assert.equal(sim('players['+defender+'].jump'),0)
 sim('for(let j=0;j<75;j++)step(.01)')
 assert.equal(sim('clock'),78)
 sim('for(let j=0;j<60;j++)step(.01)')
 assert.equal(sim('freeze'),null)
 assert(sim('clock')<78)
}
assert(html.includes('orientation:portrait')&&html.includes('Turn your phone sideways'))
console.log('Four arena renders, guest stage sync, portrait markup and 26 power pauses passed')
