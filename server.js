const http=require('http'),fs=require('fs'),path=require('path'),os=require('os');
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public'),rooms={};
const COL=['#ff4f5e','#ffc83d','#3ee0a8','#6bb8ff','#c58bff','#ff9a3d','#ff7ac8','#9be000'];
const categories=require('./questions');
const themes=[{id:'mix',n:'Everything',d:'A mix of all six themes.'},...categories.map(({id,n,d})=>({id,n,d}))];
const questions=categories.flatMap(({id,questions})=>questions.map(([prompt,answer,...decoys])=>({category:id,prompt,answer,decoys})));
const ROUND_COUNT=6;
const shuffle=items=>{
 const deck=[...items];
 for(let i=deck.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [deck[i],deck[j]]=[deck[j],deck[i]];
 }
 return deck;
};
const numbers=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
const norm=s=>{
 const key=s.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]/gu,'');
 const number=numbers.indexOf(key);
 return number<0?key:String(number);
};
const available=(r,cat)=>questions.filter(q=>!r.used.has(q.prompt)&&(cat=='mix'||q.category==cat));
function lobby(r){
 r.phase='lobby';r.qs=[];r.i=-1;r.end=0;
 r.players.forEach(p=>{p.score=0;p.fooled=0});
 if(!available(r,r.cat).length)r.cat='mix';
 push(r);
}
const code=()=>{let c;do c=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');while(rooms[c]);return c};
const ip=()=>{for(const l of Object.values(os.networkInterfaces()))for(const a of l)if(a.family=='IPv4'&&!a.internal)return a.address;return 'localhost'};
function view(r,pid){
 const v={phase:r.phase,code:r.code,vip:r.vip,cat:r.cat,i:r.i,n:r.qs.length,m:multiplier(r),end:r.end,now:Date.now(),q:r.qs[r.i]?.prompt,
 players:r.players.map(p=>({id:p.id,name:p.name,score:p.score,fooled:p.fooled,color:p.color,done:r.phase=='write'?!!r.lies[p.id]:r.phase=='vote'?r.votes[p.id]!=null:false}))};
 if(r.phase=='lobby'||r.phase=='final')v.themes=themes.map(t=>({...t,left:available(r,t.id).length}));
 if(r.phase=='vote')v.opts=r.opts.filter(o=>o.by!==pid).map(o=>({id:o.id,text:o.text}));
 if(r.phase=='reveal'){
  const {opts,index,showPicks,gain}=r.rev,answer=opts[index];
  v.rev=answer?{index,count:opts.length,text:answer.text,picks:showPicks?answer:null}:{index,count:opts.length,gain};
 }
 return v}
const push=r=>r.clients.forEach(c=>c.res.write('data:'+JSON.stringify(view(r,c.pid))+'\n\n'));
const at=(r,ms,f)=>{clearTimeout(r.t);r.end=Date.now()+ms;r.t=setTimeout(f,ms)};
const multiplier=r=>r.i>=Math.max(0,r.qs.length-2)?2:1;
function write(r){r.i++;if(r.i>=r.qs.length){clearTimeout(r.t);r.phase='final';r.end=0;return push(r)}
 r.used.add(r.qs[r.i].prompt);r.phase='write';r.lies={};r.votes={};at(r,60000,()=>vote(r));push(r)}
function vote(r){const {answer,decoys}=r.qs[r.i],o=[{text:answer,truth:true,by:null}];
 Object.entries(r.lies).forEach(([by,text])=>o.push({text,truth:false,by}));
 const used=new Set(o.map(option=>norm(option.text)));
 const target=o.length>1?5:4;
 for(const text of shuffle(decoys)){
  if(o.length>=target)break;
  const key=norm(text);
  if(used.has(key))continue;
  used.add(key);
  o.push({text,truth:false,by:null});
 }
 r.opts=shuffle(o).map((x,id)=>({...x,id}));r.phase='vote';at(r,35000,()=>reveal(r));push(r)}
function reveal(r){const m=multiplier(r),gain={};r.players.forEach(p=>gain[p.id]=0);
 const rev=r.opts.map(o=>({text:o.text,truth:o.truth,by:o.by&&r.players.find(p=>p.id==o.by).name,voters:[]}));
 r.players.forEach(p=>{const k=r.votes[p.id];if(k==null)return;rev[k].voters.push({name:p.name,color:p.color});
  if(r.opts[k].truth)gain[p.id]+=500*m;else if(r.opts[k].by){const author=r.players.find(x=>x.id==r.opts[k].by);gain[author.id]+=250*m;author.fooled++}});
 r.players.forEach(p=>p.score+=gain[p.id]);
 r.rev={opts:rev.sort((a,b)=>Number(a.truth)-Number(b.truth)),gain,index:0,showPicks:false};
 r.phase='reveal';
 showAnswer(r);
}
function showAnswer(r){
 const rev=r.rev;
 rev.showPicks=false;
 if(rev.index===rev.opts.length){
  at(r,10000,()=>write(r));
 }else{
  at(r,1500,()=>{
   rev.showPicks=true;
   at(r,3200,()=>{rev.index++;showAnswer(r)});
   push(r);
  });
 }
 push(r);
}
const body=req=>new Promise(ok=>{let d='';req.on('data',c=>d+=c);req.on('end',()=>{try{ok(JSON.parse(d||'{}'))}catch{ok({})}})});
const send=(res,o,s=200)=>{res.writeHead(s,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
const MIME={'.html':'text/html','.css':'text/css','.js':'text/javascript'};
http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname=='/events'){const r=rooms[u.searchParams.get('code')];if(!r){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache',Connection:'keep-alive'});
  const c={res,pid:u.searchParams.get('pid')||undefined};r.clients.push(c);
  res.write('data:'+JSON.stringify(view(r,c.pid))+'\n\n');
  const hb=setInterval(()=>res.write(':\n\n'),15000);return req.on('close',()=>{clearInterval(hb);r.clients=r.clients.filter(x=>x!==c)})}
 if(req.method=='POST'&&u.pathname.startsWith('/api/')){
  const a=u.pathname.slice(5),b=await body(req);
  if(a=='host'){const n=String(b.name||'').trim().slice(0,14);if(!n)return send(res,{err:'Enter a name.'});
   const c=code(),q={id:Math.random().toString(36).slice(2,9),name:n,score:0,fooled:0,color:COL[0]};
   rooms[c]={code:c,phase:'lobby',players:[q],vip:q.id,cat:'mix',used:new Set(),qs:[],i:-1,lies:{},votes:{},opts:[],end:0,clients:[]};
   return send(res,{pid:q.id,code:c,url:`http://${ip()}:${PORT}`})}
  const r=rooms[String(b.code||'').toUpperCase()];
  if(!r)return send(res,{err:'Room not found. Check the code.'},404);
  const p=r.players.find(x=>x.id==b.pid);
  if(a=='join'){const n=String(b.name||'').trim().slice(0,14);
   if(r.phase!='lobby')return send(res,{err:'This game has already started.'});
   if(!n)return send(res,{err:'Enter a name.'});
   if(r.players.some(x=>x.name.toLowerCase()==n.toLowerCase()))return send(res,{err:'That name is taken.'});
   if(r.players.length>=8)return send(res,{err:'The room is full.'});
   const q={id:Math.random().toString(36).slice(2,9),name:n,score:0,fooled:0,color:COL[r.players.length]};
   r.players.push(q);push(r);return send(res,{pid:q.id,code:r.code})}
  if(a=='rematch'&&r.phase=='final'&&p?.id==r.vip&&available(r,'mix').length)lobby(r);
  if(a=='start'&&r.phase=='lobby'&&r.players.length>1&&p?.id==r.vip){
   const deck=available(r,r.cat);
   if(!deck.length)return send(res,{err:'No fresh questions in this theme. Pick another.'});
   r.qs=shuffle(deck).slice(0,ROUND_COUNT);r.i=-1;write(r);
  }
  if(a=='setcat'&&r.phase=='lobby'&&p?.id==r.vip&&themes.some(t=>t.id==b.cat)&&available(r,b.cat).length){r.cat=b.cat;push(r)}
  if(a=='next'&&r.phase=='reveal'&&p&&p.id==r.vip&&r.rev.index===r.rev.opts.length)write(r);
  if(a=='lie'&&p&&r.phase=='write'){const t=String(b.text||'').trim().slice(0,40);
   if(!t)return send(res,{err:'Write something first.'});
   if(!norm(t))return send(res,{err:'Use at least one letter or number.'});
   if(norm(t)==norm(r.qs[r.i].answer))return send(res,{err:'Too close to the truth. Try another.'});
   if(Object.values(r.lies).some(x=>norm(x)==norm(t)))return send(res,{err:'Someone already wrote that. Be original.'});
   r.lies[p.id]=t;if(r.players.every(x=>r.lies[x.id]))vote(r);else push(r)}
  if(a=='vote'&&p&&r.phase=='vote'){const o=r.opts[b.opt];
   if(!o||o.by==p.id)return send(res,{err:'Pick another answer.'});
   r.votes[p.id]=o.id;if(r.players.every(x=>r.votes[x.id]!=null))reveal(r);else push(r)}
  return send(res,{ok:1})}
 const f=u.pathname=='/'?'index.html':u.pathname.slice(1);
 const fp=path.join(PUB,path.normalize(f));
 if(!fp.startsWith(PUB)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{'Content-Type':MIME[path.extname(fp)]||'application/octet-stream'});fs.createReadStream(fp).pipe(res);
}).listen(PORT,()=>console.log(`Big Fat Lie is running. Open http://${ip()}:${PORT} and host a game.`));
