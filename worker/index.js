const files=/*PACK*/{},cast=/*CAST*/[]
const concurrent=50, daily=10000, roomMs=300000, fightSeconds=120, introSeconds=10
export default {async fetch(req,{DB}){
 if(req.method==='GET'){
 let path=new URL(req.url).pathname
 if(path==='/')return new Response(html.replace('CAST_JSON',JSON.stringify(cast).replaceAll('<','\\u003c').replaceAll('$','$$$$')),{headers:{'Content-Type':'text/html;charset=utf-8'}})
 let file=files[path.slice(1)]
 if(typeof file!=='string')return new Response('',{status:404})
 return new Response(Uint8Array.from(atob(file),x=>x.charCodeAt(0)),{headers:{'Content-Type':path.endsWith('face')?'image/webp':'audio/mpeg','Cache-Control':'private, max-age=3600'}})
 }
 const {op,code='',secret='',data='',round=0}=await req.json(),now=Date.now(),sql=(q,...v)=>DB.prepare(q).bind(...v),json=x=>Response.json(x??{error:'expired'})
 const day=Math.floor((now+21600000)/86400000)
 const full=async()=>!!await sql('SELECT 1 FROM permits WHERE day=? AND n=?',day,daily).first()
 if(op==='new'){
 if(data.length>32000)return json(null)
 const key=crypto.randomUUID(),id=crypto.randomUUID().slice(0,8)
 await sql('DELETE FROM rooms WHERE expires<=?',now).run()
 if(await full())return json({error:'daily'})
 let row=await sql('INSERT OR IGNORE INTO rooms(code,secret,offer,expires) SELECT ?,?,?,? WHERE (SELECT count(*) FROM rooms WHERE expires>?)<? RETURNING code',id,key,data,now+roomMs,now,concurrent).first()
 return json(row?{id,key,remaining:roomMs}:{error:'busy'})
 }
 if(op==='close')return json((await sql('DELETE FROM rooms WHERE code=? AND (secret=? OR guest=?)',code,secret,secret).run()).meta.changes)
 if(op==='start'){
 if(!Number.isSafeInteger(round)||round<1)return json(null)
 // One atomic SQLite write decides the slot, even when hosts race.
 let permit=await sql('INSERT OR IGNORE INTO permits(day,n,room,round) SELECT ?,COALESCE((SELECT MAX(n) FROM permits WHERE day=?),0)+1,secret,? FROM rooms WHERE code=? AND secret=? AND expires>? AND COALESCE((SELECT MAX(n) FROM permits WHERE day=?),0)<? RETURNING n',day,day,round,code,secret,now,day,daily).first()
 if(!permit)return json({error:await full()?'daily':'expired'})
 // Only an admitted round may extend a live room. Allow delivery and up to 32 power stops at 1.28 seconds each.
 const admitted=Date.now(), threshold=(fightSeconds+introSeconds+2+42)*1000
 const lease=await sql('UPDATE rooms SET expires=CASE WHEN expires<? THEN ? ELSE expires END WHERE code=? AND secret=? AND expires>? RETURNING expires',admitted+threshold,admitted+roomMs,code,secret,admitted).first()
 return json(lease?{...permit,remaining:lease.expires-admitted}:null)
 }
 if(op==='check')return json(await sql('SELECT n,expires-? AS remaining FROM permits JOIN rooms ON room=secret WHERE code=? AND guest=? AND round=? AND expires>?',now,code,secret,round,now).first())
 if(op==='exchange'){
 let a=secret.startsWith('g')?'b':'a',b=a==='a'?'b':'a'
 if(data.length>32000)return json(null)
 return json(await sql('UPDATE rooms SET '+a+'=? WHERE code=? AND '+(a==='a'?'secret':'guest')+'=? AND expires>? RETURNING '+b+' AS incoming',data,code,secret,now).first())
 }
 if(op==='offer')return json(await sql('SELECT offer,expires-? AS remaining FROM rooms WHERE code=? AND expires>? AND answer IS NULL',now,code,now).first())
 if(op==='answer')return json((await sql('UPDATE rooms SET answer=?,guest=? WHERE code=? AND answer IS NULL AND expires>?',data,secret,code,now).run()).meta.changes)
 return json(await sql('SELECT answer FROM rooms WHERE code=? AND secret=? AND expires>?',code,secret,now).first())
}}
const html=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1,user-scalable=no,viewport-fit=cover"><title>Dholai • Rooftop Rumble</title>
<style>
*{box-sizing:border-box;touch-action:manipulation}body{margin:0;background:#180f2c;color:#fff7d3;font:bold 16px system-ui;overflow:hidden;user-select:none}canvas,#ui{position:absolute;inset:0;width:100%;height:100%}#ui{display:grid;place-items:center;text-align:center}button,input,textarea,a{font:inherit;color:inherit}button,a{cursor:pointer}button{background:#302344;border:2px solid #100d24;border-radius:8px;box-shadow:0 4px #100d24,inset 0 2px #ffffff40;padding:.65em 1em;font-weight:900;letter-spacing:.04em;text-transform:uppercase;touch-action:none}button:hover{filter:brightness(1.16)}button:active,.on{translate:0 3px;box-shadow:none}.mint{background:#55f5bb;color:#11122d}.gold{background:#ffbc3d;color:#21122c}
header,footer{position:absolute;left:3%;right:3%;display:flex;align-items:center;justify-content:space-between;font:900 clamp(10px,1.3vw,15px) monospace;letter-spacing:.13em}header{top:4%}footer{bottom:4%}header button,footer button{font-size:inherit}header b{background:#12102bba;padding:9px;border-radius:6px}i{display:inline-block;width:29px;height:17px;background:radial-gradient(circle,#ff4058 34%,#00875e 36%);vertical-align:middle;margin-right:9px}
.logo{position:absolute;top:12%;transform:rotate(-5deg) skew(-9deg)}h1{font:1000 min(14vw,24vh)/1 Arial,sans-serif;letter-spacing:-.07em;margin:0;-webkit-text-stroke:.045em #20112f;paint-order:stroke fill;text-shadow:0 .05em #ff6631,0 .1em #d82544,0 .14em #20112f, .03em .14em #20112f}.sub{background:#21122e;display:inline-block;padding:.32em 1.1em;margin-top:.85em;font:900 min(2vw,3.4vh) monospace;letter-spacing:.22em;color:#ffcf51}
.menu{position:absolute;bottom:15%;display:grid;gap:1.6vh;width:min(29vw,365px);font-size:min(2vw,3.6vh)}.menu button{transform:skew(-6deg);border:3px solid #150e27;box-shadow:0 5px #160f27,inset 0 3px #ffffff60}.menu small{font:900 .62em monospace;letter-spacing:.18em;text-shadow:1px 2px #000}
article{max-height:94dvh;overflow:auto;width:min(94vw,440px);background:#19132df7;padding:22px;border:2px solid #876396;border-radius:15px;box-shadow:0 8px #100922,0 0 0 100vmax #10072377;display:grid;gap:13px}h2,p{margin:0}p{font-size:14px;font-weight:500;line-height:1.45}input,textarea{background:#fff7df;border:none;border-radius:6px;text-align:center;color:#231330;padding:9px;width:100%;user-select:text}textarea{font:12px monospace}strong{font:900 30px monospace;color:#60efba}.row{display:flex;justify-content:center;gap:8px;flex-wrap:wrap}.pad{position:absolute;bottom:5%;display:flex;gap:1vw;align-items:end}.pad button{width:clamp(48px,8vw,90px);height:clamp(48px,8vw,90px);border-radius:50%;font-size:clamp(10px,1.45vw,17px);padding:0;opacity:.93}.pad button:disabled{filter:grayscale(1)}#hp{position:absolute;top:4%;width:90%;display:flex;gap:15px;align-items:center}#hp div{flex:1;text-align:left;text-shadow:1px 2px #111}meter{display:block;width:100%;height:26px}#msg{position:absolute;top:23%;font:bold 6vw Arial;text-shadow:3px 4px #251532}
@media(orientation:portrait){.menu{width:65vw;font-size:5vw;bottom:11%}.logo{top:15%}h1{font-size:20vw}.sub{font-size:3.2vw}footer{bottom:3%}.pad{gap:2px}.pad button{width:11vw;height:11vw;min-width:0;font-size:2.5vw}article{padding:16px}}
.select{width:min(94vw,880px);grid-template-columns:1.4fr 1fr;align-items:center;padding:16px;gap:10px}.select h2,.select>small{grid-column:1/-1}
#grid{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;grid-row:span 2}
#grid button{padding:2px;letter-spacing:0;font-size:10px;text-transform:none;box-shadow:none;overflow:hidden}
#grid img{display:block;width:100%;border-radius:4px;margin-bottom:4px}
#info img{width:min(17vh,135px);border-radius:45%;border:3px solid #ffbf46}
#info h3{margin:4px;color:#ffce66}#info b{color:#55f5bb}#info small{font-size:11px;color:#d8bedb}
#caption{position:absolute;top:17%;background:#171128d9;padding:3px 10px;border-radius:8px;font-size:clamp(11px,1.6vw,19px)}#caption:empty{display:none}
@media(orientation:portrait){.select{display:flex;flex-direction:column}.select>*{width:100%}#info img{width:80px;float:left;margin:5px}.select button{font-size:14px}}
@media(max-height:520px){.select{padding:8px;gap:6px}.select h2{font-size:16px}#grid{grid-template-columns:repeat(7,1fr)}#info img{display:none}#info p,.select small{font-size:11px}.select>button{padding:6px}.select>small{display:none}}
#stick,#actions{position:absolute;bottom:max(3.5%,env(safe-area-inset-bottom));touch-action:none;-webkit-touch-callout:none;user-select:none}
#stick{left:max(3%,env(safe-area-inset-left));width:clamp(98px,min(19vw,35vh),162px);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle,#190f2eda 0 46%,#221933a6 47%);border:2px solid #fff4cb70;box-shadow:0 5px 0 #130d28a1,inset 0 0 12px #08061d}
#stick span{position:absolute;font-size:14px;color:#ffefbecc;pointer-events:none}
#nub{width:49%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 40% 27%,#73618b,#382b55 68%);border:3px solid #ffe8bdcc;box-shadow:0 5px #160f29,0 7px 15px #10092799,inset 0 3px #fff2;pointer-events:none;transition:transform .1s}
#stick.pressed #nub{transition:none;border-color:#61ffc5}
#actions{right:max(2.5%,env(safe-area-inset-right));--d:clamp(49px,min(8vw,16vh),78px);width:calc(var(--d)*2.86);height:calc(var(--d)*2.48);pointer-events:none}
#actions button{pointer-events:auto;position:absolute;width:var(--d);height:var(--d);border-radius:50%;display:grid;justify-items:center;align-content:center;gap:2px;padding:0;font:900 calc(var(--d)*.17) system-ui;letter-spacing:0;box-shadow:inset 0 3px #fff5,0 4px #100d24,0 0 0 2px #ffffff48;touch-action:none}
#actions svg{width:46%;height:auto;fill:currentColor;pointer-events:none}
#actions .held{transform:scale(.92);filter:brightness(1.3)}
#b2{left:0;top:29.84%}#b3{left:32.52%;bottom:0;background:#ff805e;color:#291633}#b4{right:0;top:29.84%}#b5{left:32.52%;top:0}
#b5.cool{filter:grayscale(1);opacity:.8}
@media(orientation:portrait){#stick{width:min(34vw,150px)}#actions{--d:clamp(46px,15vw,68px)}}
#rotate{display:none}
#stageBtn{font:900 clamp(11px,1.3vw,16px) monospace;background:#211530ed;color:#ffdb85}
@media(orientation:portrait) and (pointer:coarse),(orientation:portrait) and (max-width:600px){
#rotate{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:9vw;gap:18px;background:radial-gradient(ellipse at 50% 30%,#773462,#1b1030 72%)}
#rotate svg{width:105px;color:#62ffd0}#rotate h2{font-size:28px}#rotate p{max-width:340px;font-size:16px}
#ui{visibility:hidden}
}
@media(max-height:450px){#stageBtn,footer button{padding:6px;font-size:10px}footer{bottom:2%}#hp{top:1%}#hp div{font-size:12px}#timer{padding:5px 12px}}
</style>
<aside id=rotate><svg viewBox="0 0 100 90" fill="none" stroke="currentColor" stroke-width="5"><rect x="7" y="36" width="86" height="46" rx="9"/><path d="M81 51V67M18 28Q43 -7 75 19L61 20M75 19L74 5"/></svg><h2>Turn your phone sideways</h2><p id=rotateHelp>Rotate to landscape to see the full arena and reach both controls.</p><button class=mint onclick="wide()">Enter fullscreen</button></aside><canvas id=c></canvas><div id=ui></div><script>
const $=id=>document.getElementById(id),g=c.getContext('2d'),ink='#21142f',mint='#40ebbb',gold='#ffac31'
const MATCH=${fightSeconds},INTRO=${introSeconds}
function formatTime(value){
 const n=Math.max(0,Math.ceil(Math.min(MATCH,value)))
 return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}
let sound=true,audio,mode='',pc,ch,host,run=0,local=false,me=0,ready=[],players=[],clock=MATCH,end='',flash=0,keys=0,other=0,seq=0,last=0,ping=0,particles=[]
function beep(f=260,d=.1,type='square'){
 if(!sound||!window.AudioContext)return
 audio??=new AudioContext();audio.resume();let o=audio.createOscillator(),v=audio.createGain();o.type=type;o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*.36,audio.currentTime+d);v.gain.value=.08;v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);o.connect(v).connect(audio.destination);o.start();o.stop(audio.currentTime+d)
}
document.addEventListener('pointerdown',()=>beep(520,.055))
function rect(x,y,w,h,k){g.fillStyle=k;g.fillRect(x,y,w,h)}
function line(x,y,X,Y,k,w=2){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.lineWidth=w;g.strokeStyle=k;g.stroke()}
function oval(x,y,w,h,k){g.fillStyle=k;g.beginPath();g.ellipse(x,y,w,h,0,0,7);g.fill()}
const arenas=['Rooftop','Kawran Bazar','Gono Bhaban','Panthapath']
let arena=0,freeze=null
function changeArena(index){
 arena=index;city()
 if($('stageName'))$('stageName').textContent=arenas[index]
}
function stages(){
 panel('CHOOSE ARENA','<p>Your selection applies to both players.</p>'+arenas.map((name,i)=>'<button onclick="changeArena('+i+');home()" class="'+(arena===i?'mint':'')+'">'+name+(arena===i?' ✓':'')+'</button>').join(''))
}
async function wide(){
 try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape')}catch{if($('rotateHelp'))$('rotateHelp').textContent='Enable auto-rotate on your phone, then turn it sideways.'}
}
function locationArt(W,H){
 g.save();g.scale(W/1100,H/590)
 let seed=331,rand=()=>((seed=seed*16807%2147483647)/2147483647),night=arena===3
 function band(y,h,a,b){let gr=g.createLinearGradient(0,y,0,y+h);gr.addColorStop(0,a);gr.addColorStop(1,b);rect(0,y,1100,h,gr)}
 function poly(points,color){g.fillStyle=color;g.beginPath();points.forEach(([x,y])=>g.lineTo(x,y));g.closePath();g.fill()}
 function sign(txt,x,y,w,color,fg='#ffe9a5'){
 rect(x-3,y-3,w+6,36,ink);rect(x,y,w,30,color);g.fillStyle=fg;g.font='900 17px system-ui';g.textAlign='center';g.fillText(txt,x+w/2,y+21,w-6)}
 function flag(x,y){line(x,y,x,y+87,'#eee2c1',3);rect(x,y,58,33,'#007b5f');oval(x+26,y+16,10,10,'#f62d4a')}
 band(0,455,...[['',''],['#734378','#ffd293'],['#67bdda','#fff7c3'],['#160f3b','#cd5b93']][arena])
 oval(555,163,night?38:67,night?38:67,night?'#fdf1cd':'#fff5b1')
 for(let i=0;i<55;i++)rect(rand()*1100,rand()*256,night?2:rand()*110,night?2:3,night?'#fffbd6':'#fff4c64d')
 for(let x=-5;x<1100;){
 let w=53+rand()*90,h=85+rand()*(night?267:180)
 rect(x,410-h,w,h,night?'#332753':'#95627755')
 for(let i=8;i<w-5;i+=13)for(let j=12;j<h;j+=18)rect(x+i,410-h+j,6,9,rand()>.65?'#ffdc8f':'#462a5644')
 x+=w+3}
 if(arena===1){
 for(let i=0;i<7;i++){
 let x=i*170-40,y=230+(i%3)*13
 rect(x,y,172,195,'#512432')
 sign(['FRESH FISH','চা • নাস্তা','FRUIT','কারওয়ান বাজার','SPICES','সবজি','RICE'][i],x+6,y-36,156,i%2?'#185450':'#983833')
 for(let j=0;j<9;j++){
 let u=x+19*j,k=j%2?'#ffe5b2':['#db4738','#1f9384','#ed9a21'][i%3]
 poly([[u,y],[u+19,y],[u+21,y+32],[u-2,y+32]],k);oval(u+9,y+32,10,8,k)}
 for(let j=0;j<4;j++){
 rect(x+9+j*40,351,37,50,'#aa582e')
 for(let n=0;n<21;n++)oval(x+16+j*40+rand()*23,338+rand()*21,5,6,['#ff553d','#8bc744','#ffb124','#be4e73'][j])}
 }
 for(let i=0;i<45;i++){
 let x=i*25,y=116+55*Math.abs(Math.sin(i/7))
 line(x,y,x+25,116+55*Math.abs(Math.sin((i+1)/7)),ink,2)
 poly([[x,y],[x+19,y+3],[x+8,y+24]],['#ffd450','#22bc98','#ff5175'][i%3])}
 }else if(arena===2){
 rect(0,320,1100,146,'#458053')
 for(let i=0;i<35;i++){let x=rand()*1100,y=200+rand()*98
 rect(x,y,10,145,'#79503f');for(let j=0;j<8;j++)oval(x+rand()*60-30,y+rand()*50,46,47,['#205950','#347756','#65a456'][j%3])}
 rect(238,233,624,159,'#ab533d')
 for(let x=257;x<850;x+=43)for(let y of [252,320]){rect(x,y,26,48,'#ffdaa0');rect(x+4,y+4,18,44,'#2e4547')}
 for(let y of [224,305,382])rect(221,y,660,9,'#ffe3b8')
 rect(430,201,240,192,'#b46142');rect(449,237,202,146,'#492836')
 for(let x=458;x<=642;x+=36)rect(x,234,12,152,'#ffe5c3')
 sign('গণভবন',456,197,188,'#125841');flag(530,110)
 for(let j=0;j<4;j++)rect(421-j*12,384+j*8,258+j*24,8,j%2?'#af7c65':'#efcea2')
 for(let x=0;x<1100;x+=19){if(x>400&&x<700)continue;rect(x,339,4,89,ink);poly([[x-4,340],[x+2,329],[x+8,340]],ink)}
 for(let x=0;x<1100;x+=18)oval(x,430,24,16,x%36?'#236045':'#378350')
 }else{
 for(let x of [-40,795]){
 rect(x,80,351,315,'#15193a')
 for(let i=0;i<10;i++)for(let j=0;j<7;j++)rect(x+6+i*34,90+j*38,30,32,['#286184','#56377c','#222b52'][j%3])
 for(let j=0;j<4;j++)rect(x,96+j*68,351,3,'#59e8f6')
 sign(x<0?'CITY MALL':'পান্থপথ',x+65,221,210,'#b12471','#fff5f4')}
 rect(0,270,1100,57,'#302142');rect(0,316,1100,5,'#ff57a2')
 for(let x=0;x<1100;x+=40){line(x,271,x+40,315,'#865e8b',4);line(x,315,x+40,271,'#865e8b',4)}
 sign('PANTHAPATH  →',451,275,198,'#006059')
 for(let x of [65,726]){rect(x,325,265,84,'#31877b');rect(x,377,265,12,'#fec044')
 for(let i=0;i<7;i++)rect(x+8+i*36,331,31,31,'#ffd290')
 for(let u of [42,215])oval(x+u,410,17,17,ink)}
 for(let x of [340,760]){line(x,160,x,430,ink,7);line(x,160,x+60,160,ink,7);oval(x+58,165,17,5,'#ffefba')}
 }
 if(arena!==2){
 for(let row=0;row<2;row++)for(let i=-1;i<47;i++){
 let x=i*25+row*12,y=341+rand()*32+row*28,k=['#362443','#348f85','#ac4353','#d89044','#595485','#ece2b3'][Math.floor(rand()*6)]
 rect(x-11,y+11,22,48,k);oval(x,y,10,14,'#bf775a');oval(x,y-7,11,8,ink)
 if(i%3===0){line(x-7,y+19,x-23,y-17,k,7);oval(x-23,y-17,4,6,'#ecad76')}}
 rect(0,415,1100,40,ink);for(let x=0;x<1100;x+=44)poly([[x,420],[x+20,420],[x+5,443],[x-15,443]],night?'#42aec3':'#efad5a')
 }
 band(451,139,night?'#493563':arena===1?'#9e5145':'#997964','#23182f')
 rect(0,451,1100,5,night?'#fe6bab':'#ffd284')
 for(let i=-12;i<=12;i++)line(550+i*54,458,550+i*91,590,'#1b113545',2)
 for(let y of [475,511,569])rect(0,y,1100,2,'#170e2a77')
 if(night)for(let i=0;i<160;i++)rect(rand()*1100,455+rand()*135,rand()*58,2,i%2?'#60faff35':'#fb5cb442')
 rect(0,0,1100,590,'#16082c26');g.restore()
}
let bg=document.createElement('canvas')
function city(){
 bg.width=c.width;bg.height=c.height
 if(arena){locationArt(c.width,c.height);bg.getContext("2d").drawImage(c,0,0);return}
 let W=c.width,H=c.height,s=g.createLinearGradient(0,0,0,H)
 ;['#39215d','#c34d76','#ff8955','#ffda74','#803855','#271833'].forEach((k,i)=>s.addColorStop(i/5,k));rect(0,0,W,H,s)
 let seed=17,r=()=>((seed=seed*16807%2147483647)/2147483647)
 oval(W*.5,H*.535,H*.147,H*.147,'#fff0a0')
 for(let i=0;i<65;i++)rect(r()*W,H*(.1+r()*.52),W*r()*.15,2+r()*5,'#ffce9040')
 for(let j=0;j<3;j++)for(let x=0;x<W;){
 let w=20+r()*63,y=H*(.68+.056*j-r()*.16),k=['#b05468','#653454','#362047'][j]
 rect(x,y,w,H,k);rect(x+7,y-8,w*.4,9,k)
 if(r()<.32){rect(x+8,y-32,18,25,k);rect(x+6,y-30,22,3,k);rect(x+15,y-41,3,10,k)}
 for(let b=5;b<w-6;b+=10)for(let a=y+6;a<H*.8;a+=14)if(r()<.41)rect(x+b,a,4,6,r()<.5?'#ffba62':'#ff8475')
 x+=w+2}
 for(let x of [W*.065,W*.935]){
 rect(x-4,H*.22,8,H*.6,ink);rect(x-23,H*.27,46,6,ink)
 for(let n=0;n<3;n++)for(let i=-20;i<20;i++){let t=i/20;line(x+t*W*.22,H*(.28+n*.032+.14*t*t),x+(t+.05)*W*.22,H*(.28+n*.032+.14*(t+.05)**2),ink,2)}
 }
 rect(0,H*.77,W,H*.23,'#241830');rect(0,H*.77,W,6,'#ffac64')
 for(let i=-14;i<=14;i++)line(W/2+i*W/19,H*.78,W/2+i*W/10,H,'#54304a')
 for(let i=0;i<5;i++)rect(0,H*(.79+i*i*.013),W,2,'#54304a')
 bg.getContext('2d').drawImage(c,0,0)
}
function size(){c.width=Math.min(1440,innerWidth*1.4);c.height=Math.min(1100,innerHeight*1.4);city()}
onresize=size;size()
const cast=CAST_JSON,roster=cast.map(f=>[f.name,f.accent,f.fabric,f.style,f.power]),images=cast.map((f,i)=>{let img=new Image();img.src='/'+i+'/face?v=MEDIA_VERSION';return img})
let session=null,deadline=0,expiry,round=0,pending=false,sounds=new Map(),saying=new Set(),speechTimer
function stopAudio(){clearTimeout(speechTimer);for(let a of saying)a.pause();saying.clear()}
function warm(i){
 for(let k of ['entry','attack','victory','defeat','special_power','entry/effect','special_power/effect']){
 let path='/'+i+'/'+k;if(!sounds.has(path))sounds.set(path,new Audio(path+'?v=MEDIA_VERSION'))
 }}
function play(i,k){
 if(!sound)return
 let a=sounds.get('/'+i+'/'+k);if(!a)return
 a.volume=k.includes('/')?.48:.87;a.currentTime=0;saying.add(a);a.onended=()=>saying.delete(a);a.play().catch(()=>{})
}
function speak(i,k){
 if(!players[i])return
 let id=players[i].id
 if(k==='entry'||k==='special_power')play(id,k+'/effect')
 play(id,k)
 if($('caption')){$('caption').textContent=cast[id].name+' • '+cast[id].lines[k];clearTimeout(speechTimer);speechTimer=setTimeout(()=>{if($('caption'))$('caption').textContent=''},2200)}
}
function release(){
 clearTimeout(expiry)
 if(session)api({op:'close',...session}).catch(()=>{})
 session=null;deadline=0;pending=false;round=0;stopAudio()
}
function limit(reason){
 home()
 let messages={daily:['DAILY LIMIT REACHED','10,000 matches today. Try again tomorrow after midnight in Bangladesh.'],busy:['ALL ROOMS BUSY','Please try again in 1 minute.'],expired:['ROOM CLOSED','Rooms last 5 minutes. Host a fresh room to play again.'],error:['SERVER UNAVAILABLE','Please try again in 1 minute.']}
 panel(...(messages[reason]||messages.error))
}
function lease(code,secret,remaining){
 clearTimeout(expiry);session={code,secret};deadline=Date.now()+remaining;expiry=setTimeout(()=>limit('expired'),remaining)
}
function choose(view=false){
 let n=local?ready.length:me
 panel(view?'FIGHTERS':'P'+(n+1)+' • SELECT FIGHTER','<div id=grid></div><section id=info></section><button class=mint id=lock></button><small>Parody • Fictional lines and synthetic voices</small>')
 mode=view?'gallery':'pick';ui.querySelector('article').className='select'
 cast.forEach((f,i)=>{
 let b=document.createElement('button');b.innerHTML='<img src="/'+i+'/face?v=MEDIA_VERSION"><span></span>';b.lastChild.textContent=f.name;b.onclick=()=>show(i);$('grid').append(b)
 })
 function show(i){
 let f=cast[i];stopAudio();warm(i)
 Array.from($('grid').children).forEach((b,j)=>b.style.borderColor=j===i?f.accent:'transparent')
 $('info').innerHTML='<img src="/'+i+'/face?v=MEDIA_VERSION"><div><h3></h3><p></p><b></b><p></p><small></small></div>'
 let labels=[f.name+' • '+f.bn,f.style,f.power.split('•')[0],f.power.split('•').slice(1).join('•'),f.outfit+' · '+f.intro]
 Array.from($('info').lastChild.children).forEach((el,j)=>el.textContent=labels[j])
 $('lock').textContent=view?'▶ Play entrance':'Choose '+f.name;$('lock').onclick=()=>{if(!view)return pick(i);stopAudio();play(i,'entry/effect');play(i,'entry')}
 }
 show(n||0)
}
async function startIf(){
 if(!host||pending||mode==='fight'||ready.some(x=>x==null)||ready[0]==null||ready[1]==null)return
 pending=true;let token=run
 try{
 let res=await api({...session,op:'start',round:++round})
 if(run!==token)return
 if(res.error){send({limit:res.error});return limit(res.error)}
 lease(session.code,session.secret,res.remaining)
 send({start:ready,round,arena});start(ready)
 }catch{if(run===token)limit('error')}
}
// Remove the uniform backdrop at render time, preserving the source PNG.
function portrait(img){
 let tile=document.createElement('canvas');tile.width=tile.height=300
 let ctx=tile.getContext('2d');ctx.drawImage(img,0,0,300,300)
 let bitmap=ctx.getImageData(0,0,300,300),d=bitmap.data
 for(let seed of [0,299]){
 let [r,g,b]=d.slice(seed*4,seed*4+3),stack=[seed]
 while(stack.length){
 let n=stack.pop(),i=n*4
 if(!d[i+3]||Math.abs(d[i]-r)+Math.abs(d[i+1]-g)+Math.abs(d[i+2]-b)>110)continue
 d[i+3]=0;stack.push(n+300,n-300);if(n%300)stack.push(n-1);if(n%300<299)stack.push(n+1)
 }}
 ctx.putImageData(bitmap,0,0);return tile
}
// Fighter poses use local coordinates, facing right. A beat peaks on its hit frame.
function pose(f,p,t){
 const k=f.move, guard=p.guard, jab=p.move===4&&p.at>0
 let elapsed=f.strike.duration-p.at, force=0,style='',wind=0
 if(jab){
   let last=0
   for(let j=0;j<f.strike.beats.length;j++){
     let [at,name]=f.strike.beats[j],next=f.strike.beats[j+1]?.[0]??f.strike.duration
     let start=j?(last+at)/2:0,stop=next===f.strike.duration?next:(next+at)/2
     if(elapsed>=start&&elapsed<=stop){
       let u=elapsed<at?(elapsed-start)/(at-start):1-(elapsed-at)/(stop-at)
       force=Math.sin(u*Math.PI/2)**2;style=name;wind=elapsed<at?Math.sin(u*Math.PI):0;break
     }last=at
   }
 }
 let bob=k==='decoy'?Math.sin(t*7)*4:0,tilt=0,slide=0,front=[-3,-112],rear=[54,-132]
 let sweep=k==='pull',kick=p.move===8&&p.at>0
 let lift=kick?Math.sin(Math.PI*Math.pow(1-p.at/(sweep?.51:.35),.74)):0
 if(p.broken>0){front=[-47,-96];rear=[65,-94];tilt=-.13}
 else if(guard){
   front=[36,-157];rear=[54,-148];tilt=.07
   if(k==='shield'){front=[45+17*Math.cos(t*10),-140+21*Math.sin(t*10)];rear=[51,-128]}
   if(k==='pull'){front=[29,-142];rear=[43,-161]}
   if(k==='pulse'){slide=-11;tilt=-.08}
   if(k==='counter'){front=[13,-138];rear=[55,-154]}
 }else if(jab){
   let points={straight:[109,-133],palm:[121,-135],chop:[96,-124],rise:[82,-165],low:[95,-86],upper:[69,-174],cross:[112,-127],hook:[86,-145],press:[81,-117],elbow:[43,-145]}
   let target=points[style]||front,hand=style==='cross'?rear:front
   hand[0]+=(target[0]-hand[0])*force;hand[1]+=(target[1]-hand[1])*force
   tilt=.105*force
   if(style==='chop'){front[1]-=wind*87;front[0]+=32*wind;tilt-=wind*.14}
   if(style==='rise'||style==='upper'){front[1]+=wind*40;bob+=wind*16-force*6}
   if(style==='hook'){front[0]-=wind*45;front[1]-=25*wind;tilt-=wind*.23}
   if(style==='low'){let fake=Math.sin(Math.min(1,elapsed/.23)*Math.PI);rear=[54+39*fake,-134-36*fake];bob+=force*21}
   if(k==='canal')slide=-16*Math.max(0,1-p.at/.27)
   if(k==='reflect')slide=force*17-wind*15
   if(k==='charge'){slide=force*19;tilt+=.12*force}
   if(k==="counter")tilt-=wind*.12
   if(k==='pulse')slide=-12*(1-force)
   if(k==='dash')slide=9*force
 }else if(p.at>0&&p.move===32){front=[80,-131];rear=[54,-150];tilt=.12}
 if(p.hurt){tilt=-.22;front=[-40,-106];rear=[58,-109]}
 return {bob,slide,tilt:tilt-.12*lift,front,rear,style,force,lift,sweep}
}
function fighter(x,y,z,id,dir,t,p={}){
 const f=cast[id],a=f.accent,b=f.fabric,k=f.move,hit=p.hurt>0,guard=p.guard
 const {cut,sleeve,width,height,stance}=f.body,skin=f.head.skin
 const sari=['silver','pearl','floral'].includes(cut),suit=['cards','stripe','pixel'].includes(cut)
 const long=['mandarin','teal','kurta','waistcoat'].includes(cut)
 const trim=cut==='silver'?'#daefff':cut==='pearl'?'#bb8b4d':cut==='floral'?'#ffd1a4':a
 const m=pose(f,p,t),walk=p.walk?Math.sin(t*(k==='dash'?20:14)):0
 const down=(p.duck?43:guard?9:0)+m.bob+Math.sin(t*4+id)*2,dx=hit?-13:m.slide
 g.save();g.translate(x,y-(p.jump||0));g.scale(dir*z,z)
 g.lineJoin='round';g.lineCap='round'
 oval(0,p.jump||0,stance+23,8,'#11092285');g.scale(1,height)
 function path(d,c,stroke=ink,w=2.6){
   let shape=new Path2D(d);if(c){g.fillStyle=c;g.fill(shape)}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(shape)}
   return shape
 }
 function segment(x,y,u,v,r,s,color){
   g.save();g.translate(x,y);g.rotate(Math.atan2(v-y,u-x))
   let len=Math.hypot(v-y,u-x),shade=g.createLinearGradient(0,-r,0,r)
   shade.addColorStop(0,color);shade.addColorStop(.62,color);shade.addColorStop(1,ink)
   g.beginPath();g.moveTo(0,-r);g.lineTo(len,-s);g.arc(len,0,s,-Math.PI/2,Math.PI/2);g.lineTo(0,r);g.arc(0,0,r,Math.PI/2,Math.PI*1.5)
   g.fillStyle=shade;g.fill();g.strokeStyle=ink;g.lineWidth=2.4;g.stroke()
   line(0,-r*.55,len*.7,-s*.55,'#ffffff32',2.5);g.restore()
 }
 function limb(x,y,u,v,w,color){segment(x,y,u,v,w/2,w/2,color)}
 function leg(s){
   let extend=s>0?m.lift:0,stride=k==='dash'?9:18
   let foot=s*(stance+walk*stride)+extend*(m.sweep?99:84)
   let fy=-10-Math.max(0,s*walk)*12-extend*(m.sweep||p.duck?21:89)
   let knee=foot*.68+13+down*.33,ky=(fy-66+down)*.5-extend*(m.sweep?9:16)
   let pants=sari?b:long&&cut!=='kurta'?sleeve:cut==='scarf'?'#343c56':cut==='field'?'#505638':b
   segment(dx*.55+15*s,-69+down,knee,ky,16*width,12,pants)
   segment(knee,ky,foot,fy,12,8,pants)
   g.save();g.translate(foot,fy);g.rotate(-extend*.74)
   let shoe=cut==='kurta'?'#65efc4':cut==='field'?'#482d24':'#272136'
   path('M-10 -10L6 -10Q10 -3 22 -2Q32 0 27 8H-12Z',shoe)
   line(-10,7,26,7,cut==='kurta'?'#fffce9':'#0f0e1d',3)
   for(let j=0;j<3;j++)line(5+j*3,-6+j,3+j*3,-2+j,'#ffffff88',1.4)
   g.restore()
 }
 leg(-1);leg(1)
 g.translate(dx,down-68);g.rotate(m.tilt);g.translate(0,68)
 function arm(side,hand){
   let [hx,hy]=hand,shoulder=side*30*width,ex=(hx+shoulder)*.5-9,ey=Math.min(-80,(hy-120)*.5+29)
   if(side<0&&m.style==='elbow'){ex+=69*m.force;ey-=24*m.force}
   if(side<0&&m.style==='hook')ey-=38*m.force
   let rolled=cut==='scarf',bare=rolled||sari||cut==='band'
   segment(shoulder,-123,ex,ey,13*width,10,sleeve)
   segment(ex,ey,hx,hy,10,7,bare?skin:sleeve)
   g.save();g.translate(hx,hy);g.rotate(Math.atan2(hy-ey,hx-ex))
   if(rolled)line(-Math.hypot(hy-ey,hx-ex)+2,-10,-Math.hypot(hy-ey,hx-ex)+2,10,'#fff7d8',6)
   if(!bare||cut==='band'||sari)line(-6,-7,-6,7,cut==='band'?'#ffdb26':sari?trim:long?'#9993a5':'#f9f3dd',cut==='band'?9:4)
   let open=['palm','rise','press','chop'].includes(m.style)||guard&&sari
   g.rotate(open?-.76:0)
   path(open?'M-2 -7Q7 -14 20 -9Q26 -5 20 1L12 7L-3 7Z':'M-2 -7Q4 -13 14 -9Q20 -6 17 5Q15 11 2 9L-2 6Z',skin)
   for(let j=0;j<3;j++)line(11,-6+j*4,open?19:15,-6+j*4,'#692d34',1.2)
   oval(5,4,6,3,'#6d313655');line(2,-7,9,-8,'#ffebc6a0',2);g.restore()
 }
 arm(1,m.rear)
 g.save();g.scale(width,1)
 let coat=long||cut==='field',hem=sari?-23:coat?-48:-61
 let shape=path('M-40 -126Q-32 -140 0 -140Q31 -140 39 -126L30 -92L'+(sari?49:37)+' '+hem+'Q0 '+(hem+12)+' '+(sari?-48:-37)+' '+hem+'L-33 -92Z',long?sleeve:b)
 g.save();g.clip(shape)
 if(sari){
   for(let j=-4;j<=4;j++)line(j*6,-80,j*12,-17,'#28173142',3)
   path('M-50 -53Q8 -81 45 -128L48 -86Q26 -63 -47 -36Z',sleeve,trim,3)
   path('M-49 -113L-19 -150Q4 -101 47 -84L42 -65Q-7 -77 -49 -113Z',b,trim,3)
   for(let j=0;j<10;j++){
     let u=j*8-36,v=-117+j*5
     if(cut==='floral'){for(let n=0;n<5;n++)oval(u+3*Math.cos(n*1.257),v+3*Math.sin(n*1.257),2,2,'#ffd5cc');oval(u,v,1.7,1.7,'#ffb931')}
     else oval(u,v,2,2,'#fffdf4')
   }
   for(let j=-40;j<=40;j+=8)oval(j,-25-j*j*.003,2,2,trim)
   path('M-50 -34Q0 -18 50 -34',null,trim,4)
 }else if(suit){
   if(cut==='stripe')for(let j=-40;j<41;j+=6)line(j,-139,j+4,-50,'#d9d2ff68',1)
   path('M-18 -137L5 -84L24 -138Z','#fff2dc')
   let tie=cut==='pixel'?'#31cbdc':cut==='stripe'?'#ac6bda':'#b33252'
   path('M0 -127L10 -127L8 -119L13 -94L5 -84L-2 -94L3 -119Z',tie,ink,1.4)
   if(cut==='pixel')for(let j=0;j<6;j++)rect(2+j%2*4,-120+j*5,4,4,'#222452')
   path('M-20 -139L-28 -119L-19 -116L-24 -109L6 -81Z',sleeve)
   path('M21 -138L29 -119L21 -116L26 -111L3 -80Z',sleeve)
   if(cut==='cards')for(let j=0;j<3;j++){rect(14+j*3,-111+j,11,14,'#fff8da');rect(15+j*3,-110+j,9,3,['#f46b53','#39a4cd','#ce3656'][j])}
   if(cut==='stripe')path('M14 -99L20 -109L24 -104L29 -111L30 -98Z','#ca78fa')
   line(14,-98,31,-98,ink,3);oval(5,-74,2,2,'#dbb364')
 }else{
   if(long&&cut!=='kurta')path('M-34 -136L-28 -116L-34 -67L-3 -65L4 -72L11 -65L34 -67L29 -115L34 -136Z',b)
   if(cut==='waistcoat')path('M-17 -136L4 -102L23 -136Z',sleeve)
   if(cut==='field'){
     for(let u of [-26,12]){rect(u,-110,17,19,'#404324');rect(u,-109,17,6,'#99965a');oval(u+9,-104,2,2,ink)}
     line(-36,-70,35,-70,'#362630',9);rect(-3,-74,14,8,'#debc60')
   }
   line(5,-125,5,-68,'#16132774',2)
   for(let n=0;n<5;n++)oval(9,-119+n*11,1.9,2,cut==='mandarin'?'#eee7cc':'#bba37b')
   if(cut==='band')line(15,-103,31,-103,'#625976',2)
 }
 let shade=g.createLinearGradient(-40,0,40,0);shade.addColorStop(0,'#11072983');shade.addColorStop(.6,'#ffffff08');shade.addColorStop(1,'#12072660')
 g.fillStyle=shade;g.fill(shape);g.restore()
 if(cut==='scarf'){
   path('M-29 -130Q-10 -113 26 -134L31 -121L15 -114L30 -58L13 -54L1 -108L-28 -117Z','#ff7028')
   line(15,-68,27,-71,'#ffcd63',3)
 }
 g.restore()
 // Anchor each portrait at its jaw, in the same local frame as the chest.
 let img=images[id],head=f.head
 g.save()
 g.translate(1,-132)
 oval(0,1,24,9,'#140e2988')
 if(!sari){
   // The short neck fills the space underneath the jaw when blocking.
   g.beginPath();g.moveTo(-13,-25);g.lineTo(13,-25);g.lineTo(14,-1)
   g.quadraticCurveTo(4,15,-14,0);g.closePath()
   g.fillStyle=head.skin;g.fill();g.strokeStyle=ink;g.lineWidth=3;g.stroke()
   oval(0,-11,13,8,'#61241366')
   g.fillStyle=long||cut==='field'||cut==='band'?b:'#fff2dc'
   g.beginPath();g.moveTo(-17,-6);g.lineTo(3,5);g.lineTo(-9,13);g.lineTo(-23,0);g.closePath();g.fill()
   g.beginPath();g.moveTo(16,-6);g.lineTo(3,5);g.lineTo(12,13);g.lineTo(20,0);g.closePath();g.fill()
 }else{
   limb(-23,1,0,11,12,b);limb(0,11,24,-3,12,b)
   line(-23,1,0,11,trim,2);line(0,11,24,-3,trim,2)
 }
 if(img.naturalWidth){
   img.cut??=portrait(img)
   g.rotate(guard?.095:hit?-.07:Math.sin(t*3)*.024)
   g.translate(guard?3:0,sari?-4:-14)
   let scale=head.width/180
   g.scale(scale,scale);g.translate(-head.x,-head.y)
   img.mask??=new Path2D(head.mask)
   g.clip(img.mask)
   g.drawImage(img.cut,0,0,180,180)
 }
 g.restore()
 arm(-1,m.front)
 if(hit)oval(0,-176,56,53,'#ffefd054')
 if(p.protect>0){g.strokeStyle=a;g.lineWidth=6;g.beginPath();g.arc(0,-115,128,0,7);g.stroke()}
 g.restore()
}
function panel(title,body){mode='panel';ui.innerHTML='<article><h2>'+title+'</h2>'+body+'<button onclick="home()">Back home</button></article>'}
function home(){
 freeze=null;release();run++;if(pc)pc.close();pc=ch=null;local=false;mode='home';keys=other=0
 ui.innerHTML='<header><b><i></i>DHAKA • BD</b><div><button id=snd>Sound</button> <button onclick="help()">?</button></div></header><div class=logo><h1>DHOLAI</h1><div class=sub>ROOFTOP RUMBLE</div></div><div class=menu><small>PRIVATE &nbsp; 1 VS 1</small><button class=mint onclick="connect(true)">＋ Host game</button><button class=gold onclick="connect(false)">↗ Join game</button></div><footer><button onclick="couch()">2P Keyboard</button><button id=stageBtn onclick="stages()">Arena · <span id=stageName>'+arenas[arena]+'</span> ▾</button><button onclick="choose(true)">13 Fighters</button></footer>'
 $('snd').onclick=()=>{sound=!sound;$('snd').textContent=sound?'Sound on':'Muted'};$('snd').textContent=sound?'Sound on':'Muted'
}
function help(){panel('HOW TO PLAY','<p>Host a room and send the invitation to a friend. Choose different fighters or play a mirror match. The host selects the arena on the home screen. Turn your phone sideways to play.</p><p>Drag the left stick to move. Push up to jump or down to duck. Use the four buttons on the right to attack and block. Hold Guard while standing to stop standing jabs and kicks. Pull down and hold Guard to block crouching attacks. Attack at the opposite height to break a guard. Punch fast, kick from farther away, or unleash a power every eight seconds. A power freezes the clock and opponent. Only defenses already active before the freeze can counter it. Win by knockout or lead on health after two minutes.</p><p>Keyboard → A D · W jump · S duck · F punch · G kick · H guard · J power</p><p>Local player 2 → ← → · ↑ jump · ↓ duck · K punch · L kick · O guard · P power</p><p>Rooms last five minutes and renew before a round if time is short. Only play trusted friends. Jump over low attacks and duck under cards. Direct play may expose your IP to your opponent.</p>')}
async function couch(){
 let token=++run;panel('OPENING ROOM','Checking availability…')
 try{let r=await api({op:'new',data:'keyboard'});if(token!==run)return
 if(r.error)return limit(r.error)
 lease(r.id,r.key,r.remaining);local=true;host=true;me=0;ready=[];choose()
 }catch{if(token===run)limit('error')}
}
function send(m){if(ch?.readyState==='open')ch.send(JSON.stringify(m))}
function pick(i){
 if(local){ready.push(i);if(ready.length<2)return choose()}
 else{ready[me]=i;send({pick:i});panel('LOCKED IN','Waiting for your friend…')}
 startIf()
}
function copyField(id){let el=$(id);el.select();try{if(!document.execCommand('copy'))navigator.clipboard.writeText(el.value).catch(()=>{})}catch{}}
async function api(body){let r=await fetch('/room',{method:'POST',keepalive:body.op==='close',body:JSON.stringify(body)});if(!r.ok)throw Error();return r.json()}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function connect(h,code){
 let auth='g'+crypto.randomUUID(),token=++run;host=h;me=h?0:1;ready=[];ping=0
 function fail(){if(token===run){if(deadline&&deadline-Date.now()<2000)return limit('expired');release();run++;pc?.close();panel('CONNECTION LOST','<p>Room expired, unavailable or direct connection failed. Try a new room or another network. Both players must use the same version.</p>')}}
 function waitInput(){return new Promise(r=>$('accept').onclick=()=>r($('entry').value.trim()))}
 try{
 if(!h&&!code){panel('JOIN GAME','<input id=entry placeholder="8-character room code or link"><button id=accept class=mint>Join room</button>');code=await waitInput();code=code.split('#').pop().toLowerCase()}
 if(token!==run)return
 panel('CONNECTING','Gathering network addresses…')
 const peer=pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
 function wire(d){ch=d;d.onclose=fail;d.onopen=()=>{if(token===run)choose()};if(d.readyState==="open")choose();d.onmessage=e=>{if(token===run)receive(JSON.parse(e.data))}}
 if(h)wire(peer.createDataChannel('ring'))
 else{
 peer.ondatachannel=e=>wire(e.channel)
 let info=await api({op:'offer',code});if(token!==run)return;if(info.error)return limit(info.error);let offer=info.offer;lease(code,auth,info.remaining)
 await peer.setRemoteDescription({type:'offer',sdp:offer})}
 await peer.setLocalDescription(h?await peer.createOffer():await peer.createAnswer())
 for(let i=0;i<45&&peer.iceGatheringState!=='complete';i++)await sleep(100)
 if(token!==run)return
 let data=peer.localDescription.sdp,answer
 if(h){
 let r=await api({op:'new',data});if(token!==run)return
 if(r.error)return limit(r.error)
 let {id,key}=r;lease(id,key,r.remaining)
 code=id;auth=key;panel('ROOM OPEN','<strong>'+id.toUpperCase()+'</strong><p>Invite a friend with site access. 5-minute room · Automatically renews before a fight if needed.</p><input id=out readonly value="'+location.origin+'/#'+id+'"><button id=copy class=mint>Copy invite link</button><p>Waiting for player 2…</p>');$('copy').onclick=()=>copyField('out')
 while(token===run&&!answer){await sleep(1200);if(token!==run)return;answer=(await api({op:'poll',code:id,secret:key})).answer}
 }else{if(!await api({op:'answer',data,code,secret:auth}))throw Error()}
 if(token!==run)return
 if(h)await peer.setRemoteDescription({type:'answer',sdp:answer})
 if(ch?.readyState!=='open')panel('CONNECTING','Waiting for direct link…')
 setTimeout(async()=>{
 if(token!==run||ch?.readyState==='open')return
 
 if(ch)ch.onclose=null
 peer.close()
 let queue=[],serial=0,seen=0,prev=0,stamp=Date.now()
 ch={readyState:'open',send(raw){
 let m=JSON.parse(raw)
 if(m.state)queue=queue.filter(e=>!e[1].state||e[1].end)
 queue.push([++serial,m]);queue=queue.slice(-24)
 }}
 choose()
 while(token===run){
 try{
 let {incoming,error}=await api({op:'exchange',code,secret:auth,data:JSON.stringify([Date.now(),queue])})
 if(token!==run)return
 if(error)return limit(error);if(incoming){
 let [time,list]=JSON.parse(incoming)
 if(time!==prev){prev=time;stamp=Date.now()}
 for(let [n,m] of list)if(n>seen){seen=n;receive(m)}
 }
 if(Date.now()-stamp>26000)return fail()
 }catch{return fail()}
 await sleep(mode==='fight'?115:450)
 }
 },8500)
 }catch{fail()}
}
async function receive(m){
 if(m.limit)return limit(m.limit)
 if(Number.isInteger(m.pick)&&cast[m.pick]&&mode!=='fight'&&mode!=='over'){ready[1-me]=m.pick;warm(m.pick);startIf()}
 if(m.start&&!host&&m.round===round+1&&m.start.length===2&&m.start.every(x=>Number.isInteger(x)&&cast[x])){
 let token=run;try{
 let ok=await api({...session,op:'check',round:m.round});if(token!==run)return
 if(!ok.n)return limit(ok.error||'error');lease(session.code,session.secret,ok.remaining);round=m.round;if(Number.isInteger(m.arena)&&arenas[m.arena])changeArena(m.arena);start(m.start)
 }catch{if(token===run)limit('error')}}
 if(m.voice&&!host&&['attack','special_power'].includes(m.voice))speak(m.i,m.voice)
 if(m.k!=null&&host){other=m.k;if(m.down&&!m.locked)attack(1,m.down)}
 if(m.state&&!host&&mode==='fight'){
 let pred=players[1],s=m.state[1]
 if(!freeze&&!m.freeze&&!s.hurt&&Math.abs(pred.x-s.x)<65)s.x=pred.x*.78+s.x*.22
 if(!freeze&&!m.freeze&&pred.at>s.at&&pred.move===s.move)s.at=pred.at
 players=m.state;clock=m.clock;freeze=m.freeze||null
 if(m.end)finish(String(m.end).replace(/[^A-Z12 !]/g,""))}
 if(m.hit&&!host)impact(...m.hit)
 if(m.ping)send({pong:m.ping});if(m.pong)ping=Math.round(performance.now()-m.pong)
 if(m.again&&mode==='over'){again[1-me]=true;restart()}
}
let again=[]
function controller(){
 const stick=$('stick'),nub=$('nub')
 let owner=null,mask=0
 function move(e){
   if(owner!==e.pointerId)return
   const r=stick.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1
   const d=Math.hypot(x,y),scale=.26*r.width/Math.max(1,d)
   nub.style.transform='translate('+x*scale+'px,'+y*scale+'px)'
   let dx=x/Math.max(1,d),dy=y/Math.max(1,d)
   let next=(dx<-.31?1:dx>.31?2:0)|(dy<-.54?64:dy>.48?128:0)
   for(let bit of [1,2,64,128])if((next^mask)&bit)input(bit,!!(next&bit))
   mask=next
 }
 function drop(e){
   if(e&&e.pointerId!==owner)return
   for(let bit of [1,2,64,128])if(mask&bit)input(bit,false)
   owner=null;mask=0;nub.style.transform='';stick.classList.remove('pressed')
 }
 stick.onpointerdown=e=>{if(owner!==null)return;owner=e.pointerId;stick.setPointerCapture(owner);stick.classList.add('pressed');move(e)}
 stick.onpointermove=move;stick.onpointercancel=stick.onlostpointercapture=stick.onpointerup=drop
 const resets=[drop]
 for(let [i,label] of ['Jab','Kick','Guard','Power'].entries()){
   let b=$('b'+(i+2)),bit=4<<i,active=null
   b.setAttribute('aria-label',label)
   const release=e=>{if(active===null||e&&active!==e.pointerId)return;active=null;b.classList.remove('held');input(bit,false)}
   resets.push(release)
   b.onpointerdown=e=>{if(active!==null||bit===32&&players[me].cd>0)return;active=e.pointerId;b.setPointerCapture(active);b.classList.add('held');input(bit,true)}
   b.onlostpointercapture=b.onpointercancel=b.onpointerup=release
 }
 resetControls=()=>resets.forEach(fn=>fn())
}
let resetControls=()=>{}
function start(ids){
 freeze=null
 pending=false;stopAudio();ids.forEach(warm);ready=ids;mode='fight';clock=MATCH+INTRO;last=performance.now();end='';again=[];keys=other=0;particles=[]
 players=ids.map((id,i)=>({id,x:i?735:265,hp:100,at:0,wait:0,hurt:0,cd:0,move:0,broken:0,jump:0,vy:0,protect:0}))
 ui.innerHTML='<div id=hp><div id=l></div><button id=timer onclick="home()"></button><div id=r></div></div><div id=caption></div><div id=msg></div><div id=stick role=group aria-label="Movement joystick"><span style="left:5%">◀</span><span style="right:5%">▶</span><span style="top:2%">▲</span><span style="bottom:2%">▼</span><div id=nub></div></div><div id=actions></div>'
 const icons=['M4 11V6Q5 4 8 5V11H9V4Q11 2 13 4V11H14V5Q16 3 18 5V11H19V7Q22 6 22 9V15L18 21H8L2 14V10Q4 9 6 12L9 15H15V13H8L6 11Z','M3 3H11L13 12L21 16Q24 18 21 20H4L2 17L5 13Z','M12 1L22 5V11Q20 19 12 23Q4 19 2 11V5ZM12 5V19Q18 15 18 8Z','M14 1L3 14H10L8 23L22 9H14L17 1Z']
 $('actions').innerHTML=['Jab','Kick','Guard','Power'].map((name,i)=>'<button id=b'+(i+2)+' class="'+['mint','','','gold'][i]+'"><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="'+icons[i]+'"/></svg><span id=label'+i+'>'+name+'</span></button>').join('')
 controller()
 speak(0,'entry');let token=run;setTimeout(()=>{if(token===run&&mode==='fight')speak(1,'entry')},2450)
}
function finish(w){let winner=w.includes('1')?0:1
 if(w!=='DRAW'){stopAudio();speak(winner,'victory');let token=run;setTimeout(()=>{if(token===run&&mode==='over')speak(1-winner,'defeat')},2600)}
 mode='over';beep(600,.5);panel(w,'<button class=mint id=rem>Rematch</button>');mode='over';$('rem').onclick=()=>{again[me]=true;send({again:1});$('rem').innerText='Waiting…';restart()}}
function restart(){if(host&&(local||again[0]&&again[1]))startIf()}
function input(k,on,two=false){
 if(mode!=='fight')return
 if(two)other=on?other|k:other&~k
 else{keys=on?keys|k:keys&~k;if(!host)send({k:keys,down:on?k:0,locked:!!freeze})}
 if(on)attack(two?1:me,k)
}
onkeydown=onkeyup=e=>{if(e.repeat)return;let extra=['w','s','arrowup','arrowdown'].indexOf(e.key.toLowerCase());if(extra>=0&&(extra<2||local))return input(extra%2?128:64,e.type==='keydown',extra>=2)
 let i=['a','d','f','g','h','j','arrowleft','arrowright','k','l','o','p'].indexOf(e.key.toLowerCase());if(i>=0&&(i<6||local))input(1<<(i%6),e.type==='keydown',i>=6)}
window.onpagehide=()=>{if(session)home()}
onblur=()=>{resetControls();keys=0;if(local)other=0;if(!host)send({k:0})}
function attack(i,k){
 if(freeze)return
 if(mode==='fight'&&clock<=MATCH&&k===64&&!players[i].jump)players[i].vy=410; if(mode!=='fight'||clock>MATCH||![4,8,32].includes(k))return
 let p=players[i];if(p.wait>0||p.hurt>0||p.guard||k===32&&p.cd>0)return
 let f=cast[p.id],big=k===32
 p.low=!!((i===me?keys:other)&128)&&!p.jump
 p.at=k===4?f.strike.duration:k===8?(f.move==='pull'?.51:.35):big&&f.move==='charge'?1.2:.31
 p.move=k;p.wait=k===4?Math.max(f.recovery,p.at+.035):p.at+.25;p.pending=true;p.beat=0
 if(big){
 const duration=f.move==='charge'?1.28:.86
 freeze={i,left:duration,duration,still:performance.now()/1000}
 let target=players[1-i]
 target.guard=false;target.walk=0;target.at=0;target.pending=false;target.follow=0
 p.walk=0;p.cd=f.cooldown;if(f.move==='decoy')p.x=Math.max(75,Math.min(925,p.x+(i?100:-100)))}
 if(host&&(big||!p.voice||p.voice-clock>3)){let voice=big?'special_power':'attack';p.voice=clock;speak(i,voice);send({voice,i})}
 beep(big?720:150,.14,'sawtooth')
}
function strike(i,damage,kind){
 let p=players[i],q=players[1-i],dir=i?-1:1
 if(q.jump>25&&['wave','pull','canal'].includes(kind)||q.duck&&kind==='cards')return
 if(q.protect>0){
 let type=cast[q.id].move
 if(type==='shield'||type==='counter'&&kind==='melee'||type==='reflect'&&['cards','rings','wave','canal','echo'].includes(kind)){
 q.protect=0;if(type!=='shield'){p.hp=Math.max(0,p.hp-damage);p.hurt=.2}return}}
 // Lock attack height on input. The defender can still change stance before impact.
 if(kind==='melee'&&q.guard&&!!p.low!==!!q.duck){
   q.guard=false;q.broken=.55
 }
 q.hp=Math.max(0,q.hp-(q.guard?0:damage))
 if(!q.guard){q.hurt=.16;q.x=Math.max(75,Math.min(925,kind==='pull'?p.x+dir*117:q.x+dir*(kind==='wave'?165:kind==='melee'?19:38)))
 if(cast[q.id].move==='charge'&&q.pending){q.pending=false;q.at=0}}
 impact(1-i,kind!=='melee');send({hit:[1-i,kind!=='melee']})
}
function resolve(i,p){
 let f=cast[p.id],k=f.move,q=players[1-i],gap=Math.abs(q.x-p.x),big=p.move===32,jab=p.move===4
 if(!p.pending)return
 if(jab){
   let beats=f.strike.beats
   while(p.beat<beats.length&&f.strike.duration-p.at>=beats[p.beat][0]){
     let [time,style]=beats[p.beat++]
     let range=style==='palm'?195:style==='elbow'?146:style==='upper'?154:168
     let damage=Math.floor(f.jab*p.beat/beats.length)-Math.floor(f.jab*(p.beat-1)/beats.length)
     if(gap<range&&q.jump<(style==='low'?34:80))strike(i,damage,'melee')
   }
   if(p.beat===beats.length)p.pending=false
   return
 }
 if(p.at>=(big?.2:k==='pull'?.31:.21))return
 p.pending=false
 if(!big){if(gap<(k==='pull'?222:208)&&q.jump<(k==='pull'?26:75))strike(i,12,'melee');return}
 if(['shield','counter','reflect'].includes(k)){p.protect=1;return}
 if(['charge','dash','decoy'].includes(k))p.x+=(i?-1:1)*Math.max(0,Math.min(gap-115,k==='charge'?500:345))
 let range=({canal:950,pulse:270,charge:660,dash:500,decoy:500})[k]||485
 if(gap<=range){
 let count=({cards:3,rings:3,pulse:2,echo:2})[k]||1
 let dmg=Math.floor(f.damage/count);strike(i,f.damage-dmg*(count-1),k)
 p.follow=count-1;p.delay=k==='echo'?.5:.25;p.each=dmg;p.range=range}
}
function impact(i,big){
 let p=players[i];flash=big?.13:.045;beep(big?120:90,.19,'triangle')
 for(let j=0;j<14;j++)particles.push({x:p.x,y:105,v:Math.random()*480-240,w:Math.random()*460-160,life:.3})
}
function step(dt){
 if(freeze){
   let i=freeze.i,p=players[i]
   p.at=Math.max(0,p.at-dt);p.wait=Math.max(0,p.wait-dt)
   if(host){
     if(p.follow>0&&(p.delay-=dt)<=0){p.follow--;p.delay=.25;if(Math.abs(players[1-i].x-p.x)<p.range)strike(i,p.each,cast[p.id].move)}
     resolve(i,p)
   }
   freeze.left-=dt
   if(freeze.left<=0){
     freeze=null
     if(host&&players.some(q=>!q.hp))end=players[0].hp===players[1].hp?'DRAW':'PLAYER '+(players[0].hp>0?1:2)+' WINS!'
   }
   return
 }
 if(host)clock-=dt
 players.forEach((p,i)=>{
 if(!host&&i===0)return
 let k=i===me?keys:other
 p.vy-=950*dt;p.jump=Math.max(0,p.jump+p.vy*dt);if(!p.jump)p.vy=0
 p.duck=p.at>0?p.low:!!(k&128)&&!p.jump
 for(let prop of ['protect','at','wait','hurt','cd','broken'])p[prop]=Math.max(0,p[prop]-dt)
 p.guard=!!(k&16)&&!p.at&&!p.hurt&&!p.broken
 p.walk=clock<=MATCH&&!p.hurt&&!p.at&&!p.guard?((k>>1&1)-(k&1)):0
 let style=cast[p.id].move,dir=i?-1:1
 p.x+=p.walk*dt*(style==='dash'?285:style==='reflect'?362:330)
 if(p.at&&p.move===4&&!p.hurt){
   let elapsed=cast[p.id].strike.duration-p.at
   if(style==='charge'&&elapsed<.2)p.x+=dir*220*dt
   if(style==='canal'&&elapsed>.26)p.x-=dir*115*dt
 }
 if(style==='pulse'&&p.guard&&k&(i?2:1))p.x-=dir*118*dt
 })
 let [a,b]=players;a.x=Math.max(75,Math.min(815,a.x));b.x=Math.min(925,Math.max(185,b.x))
 if(b.x-a.x<110){let mid=(a.x+b.x)/2;a.x=mid-55;b.x=mid+55}
 if(!host)return
 players.forEach((p,i)=>{
 if(p.follow>0&&(p.delay-=dt)<=0){p.follow--;p.delay=.25;if(b.x-a.x<p.range)strike(i,p.each,cast[p.id].move)}
 resolve(i,p)
 })
 if(clock<=0||!a.hp||!b.hp)end=a.hp===b.hp?'DRAW':'PLAYER '+(a.hp>b.hp?1:2)+' WINS!'
}
function fx(p,i,x,dir,t){
 const f=cast[p.id],a=f.accent,k=f.move
 const props={wave:'🎙️',dash:'🌉',echo:'🎮',shield:'☕',canal:'⛏️',pull:'🧵',cards:'🃏',rings:'📖',pulse:'🩺',counter:'⏲️',reflect:'🌀',charge:'🔌',decoy:'🪞'}
 g.save();g.translate(x,-108);g.scale(dir,1);g.textAlign='center';g.font='52px sans-serif'
 if(clock>MATCH&&i===+(clock<MATCH+2.5)){g.fillText(props[k],108,-35+Math.sin(t*6)*8);g.restore();return}
 if(p.at>0&&p.move===32||p.protect>0||p.follow>0){
 let u=Math.max(0,1-p.at/.31)
 g.shadowColor=a;g.shadowBlur=12;g.strokeStyle=a;g.lineWidth=7
 if(k==='charge'&&p.at>.2){for(let j=0;j<4;j++)rect(32+j*23,-75,19,30,j<(1.2-p.at)*4?a:ink)}
 else if(k==='cards'){for(let j=0;j<3;j++)g.fillText('🃏',70+((u+j/3)%1)*415,j*18-40)}
 else if(['counter','shield','reflect'].includes(k))g.fillText(props[k],95,-65)
 else if(k==='pull'){for(let j=0;j<3;j++)line(44,j*6,Math.abs(players[0].x-players[1].x),84-j*10,a,3)}
 else if(k==='decoy'){g.globalAlpha=.48;g.translate(-180,108);fighter(0,0,.86,p.id,1,t)}
 else if(['wave','rings','pulse','canal'].includes(k)){
 for(let j=1;j<=3;j++){g.beginPath();g.arc(45+u*(k==='canal'?750:180),k==='canal'?95:0,20+j*44+u*40,k==='pulse'?0:-1,k==='pulse'?7:1);g.stroke()}}
 else{for(let j=0;j<6;j++)line(-80,j*10,95+u*100,j*7-28,a,5);g.fillText(k==='echo'?'👊':'⚡',95+u*105,-20)}
 }
 g.restore()
}
function frame(ms){
 if(deadline&&Date.now()>=deadline)limit('expired');let elapsed=Math.max(0,(ms-last)/1000),dt=Math.min(.15,elapsed),W=c.width,H=c.height,t=ms/1000;last=ms
 g.drawImage(bg,0,0)
 if(mode==='fight'){
 if(host&&!freeze)clock-=elapsed-dt
 for(let rest=dt;rest>0&&!end;rest-=.016)step(Math.min(rest,.016))
 if(host&&(ms-seq>33||end)){send({state:players,clock,end,freeze});seq=ms}
 if(freeze){
 let color=cast[players[freeze.i].id].accent
 rect(0,0,W,H,'#0a0628a8')
 g.save();g.globalAlpha=.52
 for(let n=0;n<28;n++){
 let px=((n*191+t*550)%W),py=H*(.2+(n*13%28)/47)
 line(px,py,px+W*.12,py-H*.022,color,n%3+1)}
 g.restore()
 }
 let scale=Math.min(W/1000,H/540),base=H*(W<H?.68:.775)
 g.save();g.translate(W/2-500*scale+(flash>0?Math.sin(ms)*6:0),base);g.scale(scale,scale);flash-=dt
 players.forEach((p,i)=>{
 let [name,a]=roster[p.id],dir=i?-1:1,x=p.x-dir*Math.min(1,Math.max(0,clock-MATCH-(i?1:3.5)))*280
 fx(p,i,x,dir,t)
 fighter(x,0,.88,p.id,dir,freeze&&i!==freeze.i?freeze.still:t,p)
 oval(x,-250,29,17,ink);g.fillStyle=a;g.textAlign='center';g.font='bold 20px monospace';g.fillText('P'+(i+1),x,-244)
 let el=$(i?'r':'l');if(el.dataset.hp!=p.hp){el.dataset.hp=p.hp;p.hp=Number(p.hp);el.innerHTML=name+(!local&&me===i?' • YOU':'')+' '+p.hp+'<meter min=0 max=100 value='+p.hp+'></meter>'}
 })
 particles=particles.filter(o=>(o.life-=dt)>0);for(let o of particles){o.x+=o.v*dt;o.y+=o.w*dt;o.w-=960*dt;rect(o.x,-o.y,9,9,gold)}
 g.restore()
 $('msg').textContent=clock>MATCH+1?cast[players[+(clock<MATCH+2.5)].id].name:clock>MATCH?'FIGHT!':''
 $('timer').innerHTML=formatTime(clock)+' ×'+(ping?'<br><small>'+ping+' ms</small>':'')
 $('timer').title='Leave match'
 if(players.some(p=>p.broken>0))$('msg').textContent='GUARD BREAK!'
 if(freeze){
 let star=cast[players[freeze.i].id]
 $('msg').textContent=star.power.split('•')[0].trim().toUpperCase()
 }
 let cd=Math.ceil(players[me].cd);$('label3').textContent=cd||'Power';$('b5').classList.toggle('cool',!!cd)
 if(end)finish(end)
 }else{
 let tall=W<H,z=Math.min(W/485,H/470),y=H*(tall?.63:.84)
 for(let i=0;i<2;i++)fighter(W*(i?.81:.19),y,z,(Math.floor(t/7)*2+i)%cast.length,i?-1:1,t+i)
 }
 requestAnimationFrame(frame)
}
setInterval(()=>send({ping:performance.now()}),1800)
home();if(location.hash.length===9){let code=location.hash.slice(1);history.replaceState(null,'','/');connect(false,code)}
requestAnimationFrame(frame)
</script>`
