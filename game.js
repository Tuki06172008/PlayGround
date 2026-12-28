const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const $ = id => document.getElementById(id);

let W=0,H=0,DPR=1,started=false,last=0,t=0;
let coinsLeft=12,gold=0,stage=1,target=18,aim=.5;
let coins=[],particles=[],floaters=[],shake=0;
let upgrades={multiplier:1,dropSize:1,pusher:1,refund:0,big:0,magnet:0};
let sound=true,stageGold=0,gameOver=false;

function resize(){
  DPR=Math.min(devicePixelRatio||1,2); W=innerWidth; H=innerHeight;
  canvas.width=W*DPR; canvas.height=H*DPR; canvas.style.width=W+'px'; canvas.style.height=H+'px'; ctx.setTransform(DPR,0,0,DPR,0,0);
}
addEventListener('resize',resize); resize();

function updateHud(){
  $('coins').textContent=coinsLeft;
  $('gold').textContent=gold;
  $('stage').textContent=stage;
  const pct=Math.min(100,stageGold/target*100);
  $('goalFill').style.width=pct+'%';
  $('goalText').textContent=`目標 ${target-stageGold}G`;
}

function beep(freq=440,dur=.05,type='sine',vol=.035){
  if(!sound)return;
  try{const ac=beep.ac||(beep.ac=new (window.AudioContext||window.webkitAudioContext)()); const o=ac.createOscillator(),g=ac.createGain(); o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+dur);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+dur)}catch(e){}
}

function dropCoin(x=aim*W){
  if(!started||!$('modal').classList.contains('hidden')||coinsLeft<=0||gameOver)return;
  coinsLeft--; const cx=x+(Math.random()*12-6); const r=10+upgrades.dropSize*1.2;
  coins.push({x:cx,y:Math.max(125,H*.28),vx:(Math.random()-.5)*22,vy:20,r,type:'normal',phase:Math.random()*6});
  if(upgrades.big&&Math.random()<.12) coins[coins.length-1].type='ruby';
  beep(220,.04,'triangle',.018); updateHud();
}

function machine(){
  const mx=W*.5, mw=Math.min(W*.72,760), left=mx-mw/2, top=H*.23;
  return {left,right:left+mw,top,bottom:H*.83,mid:mx};
}

function burst(x,y,col='#ffd86a',n=8){
  for(let i=0;i<n;i++) particles.push({x,y,vx:(Math.random()-0.5)*180,vy:-Math.random()*150-30,life:1,col,r:2+Math.random()*3});
}

function collectCoin(c){
  let value=c.type==='ruby'?5:1;
  value*=upgrades.multiplier;
  if(upgrades.refund&&Math.random()<upgrades.refund) coinsLeft++;
  gold+=value; stageGold+=value;
  burst(c.x,c.y,c.type==='ruby'?'#ff6b91':'#ffdf79',10);
  floaters.push({x:c.x,y:c.y,text:'+'+value,life:1,col:c.type==='ruby'?'#ff91aa':'#fff0a3'});
  beep(c.type==='ruby'?620:510,.09,'square',.025); shake=5;
  if(stageGold>=target) setTimeout(stageComplete,350);
  updateHud();
}

function update(dt){
  t+=dt;
  const m=machine();
  const surface=m.top+H*.38 + Math.sin(t*2.1)*18*upgrades.pusher;
  const edge=surface+38;

  if(!started)return;
  for(const c of coins){
    c.phase+=dt*3;
    c.vy+=260*dt;
    c.x+=c.vx*dt; c.y+=c.vy*dt;
    c.vx*=Math.pow(.985,dt*60);

    if(c.x-c.r<m.left+18){c.x=m.left+18+c.r;c.vx=Math.abs(c.vx)*.55}
    if(c.x+c.r>m.right-18){c.x=m.right-18-c.r;c.vx=-Math.abs(c.vx)*.55}

    // Shelf landing and pusher pressure
    if(c.y+c.r>surface && c.y<surface+130){
      c.y=surface-c.r;
      c.vy*=-.08;
      c.vx+=(Math.cos(t*2.1)*8*upgrades.pusher)*dt;
      // Slight magnet to nearby high-value/edge coins
      if(upgrades.magnet>0){
        for(const o of coins){if(o!==c&&Math.abs(o.x-c.x)<45&&o.y>c.y-30){c.vx+=(o.x-c.x)*upgrades.magnet*.01}}
      }
    }

    // Pusher carries coins toward the front lip
    if(c.y>surface-25 && c.y<edge+20){
      c.y+=Math.max(0,Math.sin(t*2.1))*38*upgrades.pusher*dt;
    }

    if(c.y>H*.69 && c.y<H*.91 && c.x>m.left-30 && c.x<m.right+30){
      c.vy+=260*dt;
      if(c.y>H*.84){ c.remove=true; collectCoin(c); }
    }
  }
  coins=coins.filter(c=>!c.remove);

  for(const p of particles){p.life-=dt*1.5;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=220*dt}
  particles=particles.filter(p=>p.life>0);
  for(const f of floaters){f.life-=dt*.9;f.y-=45*dt}
  floaters=floaters.filter(f=>f.life>0);
  if(shake>0)shake-=dt*25;

  // Low coin warning / stage timeout
  if(coinsLeft<=0 && coins.length===0 && stageGold<target && !document.getElementById('modal').classList.contains('hidden')===false){
    coinsLeft=12+upgrades.big; gold=Math.max(0,gold-3); stageGold=Math.max(0,stageGold-3); updateHud();
    toast('投入数を補充！ −3G');
  }
}

function toast(text){const el=$('toast');el.textContent=text;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),1100)}

function roundRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}

function draw(){
  ctx.save();
  if(shake>0)ctx.translate((Math.random()-0.5)*shake,(Math.random()-0.5)*shake);

  const bg=ctx.createLinearGradient(0,0,0,H); bg.addColorStop(0,'#312943');bg.addColorStop(.58,'#181526');bg.addColorStop(1,'#100e1a');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  // background arches
  ctx.strokeStyle='rgba(154,139,174,.12)';ctx.lineWidth=1;
  for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(W/2,H*.46,150+i*68,Math.PI*.1,Math.PI*.9);ctx.stroke()}

  const m=machine();
  const mw=m.right-m.left;
  // machine shadow
  ctx.fillStyle='rgba(0,0,0,.38)';ctx.beginPath();ctx.ellipse(m.mid,H*.82,mw*.54,55,0,0,Math.PI*2);ctx.fill();
  // side rails
  ctx.fillStyle='#4a405a';ctx.fillRect(m.left-22,m.top+30,18,H*.52);ctx.fillRect(m.right+4,m.top+30,18,H*.52);
  ctx.fillStyle='#6e627e';ctx.fillRect(m.left-22,m.top+30,5,H*.52);ctx.fillRect(m.right+17,m.top+30,5,H*.52);
  // back wall
  const wall=ctx.createLinearGradient(0,m.top,0,H*.62);wall.addColorStop(0,'#493d5b');wall.addColorStop(1,'#252133');
  ctx.fillStyle=wall; roundRect(m.left,m.top,mw,H*.34,14);ctx.fill();
  ctx.strokeStyle='rgba(255,242,190,.12)';ctx.lineWidth=2;roundRect(m.left+8,m.top+8,mw-16,H*.34-16,10);ctx.stroke();
  // depth lines
  ctx.strokeStyle='rgba(255,255,255,.06)'; for(let i=1;i<5;i++){ctx.beginPath();ctx.moveTo(m.left,m.top+i*(H*.34/5));ctx.lineTo(m.right,m.top+i*(H*.34/5));ctx.stroke()}

  const surface=m.top+H*.38+Math.sin(t*2.1)*18;
  // shelf
  ctx.fillStyle='#8a7a91';ctx.beginPath();ctx.moveTo(m.left+12,surface-20);ctx.lineTo(m.right-12,surface-20);ctx.lineTo(m.right-25,surface+52);ctx.lineTo(m.left+25,surface+52);ctx.closePath();ctx.fill();
  ctx.fillStyle='#b5a4b2';ctx.beginPath();ctx.moveTo(m.left+12,surface-20);ctx.lineTo(m.right-12,surface-20);ctx.lineTo(m.right-25,surface-3);ctx.lineTo(m.left+25,surface-3);ctx.closePath();ctx.fill();
  // shelf line / pusher
  const push= (Math.sin(t*2.1)+1)*.5;
  ctx.fillStyle='#d2c18f';ctx.fillRect(m.left+20,surface-12+push*10,mw-40,18);
  ctx.fillStyle='#6d5a68';ctx.fillRect(m.left+20,surface+6+push*10,mw-40,7);

  // aim guide
  if(started && $('modal').classList.contains('hidden')){
    ctx.setLineDash([5,8]);ctx.strokeStyle='rgba(255,241,180,.42)';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(aim*W,m.top-5);ctx.lineTo(aim*W,surface-25);ctx.stroke();ctx.setLineDash([]);
  }

  // coins
  for(const c of coins){
    ctx.save();ctx.translate(c.x,c.y);
    ctx.scale(1,.72);ctx.rotate(Math.sin(c.phase)*.05);
    ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=5;ctx.shadowOffsetY=4;
    ctx.beginPath();ctx.arc(0,0,c.r,0,Math.PI*2);
    ctx.fillStyle=c.type==='ruby'?'#db5c79':'#d6a84a';ctx.fill();
    ctx.lineWidth=3;ctx.strokeStyle=c.type==='ruby'?'#ff9ab0':'#ffe18a';ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,c.r*.55,0,Math.PI*2);ctx.lineWidth=1.5;ctx.strokeStyle=c.type==='ruby'?'#8d2c45':'#9a7435';ctx.stroke();
    ctx.fillStyle=c.type==='ruby'?'#8d2c45':'#80602f';ctx.font=`bold ${c.r*.8}px Georgia`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(c.type==='ruby'?'◆':'C',0,1);
    ctx.restore();
  }

  // front dark collection lip
  ctx.fillStyle='#171421';ctx.beginPath();ctx.moveTo(m.left-20,surface+52);ctx.lineTo(m.right+20,surface+52);ctx.lineTo(m.right+42,H*.82);ctx.lineTo(m.left-42,H*.82);ctx.closePath();ctx.fill();
  ctx.fillStyle='#302a3d';ctx.fillRect(m.left-28,surface+45,mw+56,22);
  ctx.fillStyle='#f2c86b';ctx.fillRect(m.left-28,surface+43,mw+56,4);

  // particles and floaters
  for(const p of particles){ctx.globalAlpha=p.life;ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.28);ctx.fill()}ctx.globalAlpha=1;
  ctx.textAlign='center';ctx.font='900 16px Arial';for(const f of floaters){ctx.globalAlpha=f.life;ctx.fillStyle=f.col;ctx.fillText(f.text,f.x,f.y)}ctx.globalAlpha=1;

  ctx.restore();
}

function loop(now){const dt=Math.min(.033,(now-last)/1000||0);last=now;update(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);

function pointer(e){if(!started)return;const r=canvas.getBoundingClientRect();const x=e.touches?e.touches[0].clientX:e.clientX;aim=Math.max(.05,Math.min(.95,(x-r.left)/W));}
canvas.addEventListener('pointermove',pointer);canvas.addEventListener('pointerdown',e=>{pointer(e);dropCoin()});
$('dropBtn').addEventListener('click',()=>dropCoin());
$('soundBtn').addEventListener('click',()=>{sound=!sound;$('soundBtn').textContent=sound?'♪':'×'});

const rewardDefs=[
 {icon:'×2',title:'金運の倍音',desc:'落下したコインの獲得量が 2倍になる',apply(){upgrades.multiplier*=2}},
 {icon:'C+',title:'重い硬貨',desc:'投入コインが大きくなり、押し出しやすくなる',apply(){upgrades.dropSize+=1}},
 {icon:'↔',title:'強化プッシャー',desc:'押し板の往復速度と力が強くなる',apply(){upgrades.pusher+=.35}},
 {icon:'↻',title:'還流コイン',desc:'25%の確率で投入コインが戻ってくる',apply(){upgrades.refund=Math.max(upgrades.refund,.25)}},
 {icon:'◆',title:'ルビー硬貨',desc:'稀に出現するルビーが 5G になる',apply(){upgrades.big+=1}},
 {icon:'∿',title:'磁力レール',desc:'隣の硬貨を引き寄せる磁力を得る',apply(){upgrades.magnet+=1}}
];

function stageComplete(){
  if($('modal').classList.contains('hidden')===false)return;
  $('modalEyebrow').textContent=`DEPTH ${stage} CLEAR`;
  $('modalTitle').textContent=stage===8?'深淵を制覇した':'報酬を選ぶ';
  const cards=$('cards');cards.innerHTML='';
  let pool=[...rewardDefs].sort(()=>Math.random()-.5).slice(0,3);
  if(stage===8){pool=[rewardDefs[0],rewardDefs[2],rewardDefs[4]]}
  pool.forEach(def=>{const b=document.createElement('button');b.className='card';b.innerHTML=`<div class="icon">${def.icon}</div><h3>${def.title}</h3><p>${def.desc}</p>`;b.onclick=()=>{def.apply();if(stage>=8){$('modalEyebrow').textContent='THE END';$('modalTitle').textContent=`到達金貨 ${gold}G`;cards.innerHTML='<button class="card" style="grid-column:1/-1" id="restartCard"><div class="icon">↺</div><h3>再潜行</h3><p>階層1から新しい旅を始める</p></button>'; $('restartCard').onclick=resetGame}else{stage++;stageGold=0;target=15+stage*7;coinsLeft=12+stage*2;coins=[];updateHud();$('modal').classList.add('hidden');toast(`DEPTH ${stage} 突入`)} };cards.appendChild(b)});
  $('modal').classList.remove('hidden');beep(330,.14,'sine',.04);setTimeout(()=>beep(440,.15,'sine',.03),120);
}

function resetGame(){stage=1;gold=0;target=18;stageGold=0;coinsLeft=12;coins=[];particles=[];floaters=[];upgrades={multiplier:1,dropSize:1,pusher:1,refund:0,big:0,magnet:0};updateHud();$('modal').classList.add('hidden');toast('新たな潜行開始')}

$('startBtn').onclick=()=>{$('intro').classList.add('hidden');started=true;beep(260,.08,'triangle',.035);updateHud();};
updateHud();
