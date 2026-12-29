// Tideline Curling — complete match: 4 ends, 6 stones a side, hammer, called shots,
// living melt-lane ice, sweeping with a polished brush trail, AI skip, takeouts & freezes.
import {SHEET,stepStone,collideStones,applySheetBounds,scoreEnd,predictPath,inHouse} from './physics.js';
import {chooseAiShot,aiCallLabel} from './ai.js';
import {initAudio,toggleMute,playClack,playBrush,playRelease,playScore,playCrowd} from './audio.js';

const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
let seed=Number(params.get('seed')||20261229)>>>0;
function rng(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

const ENDS=4,PER_END=6;
const state={mode:'title',end:1,score:{you:0,ai:0},callPts:0,hammer:'you',stones:[],thrownThisEnd:0,
  turn:'you',call:'draw',spin:1,aimAngle:0,power:0,charging:false,chargeDir:1,active:null,
  brush:{x:0,y:0,down:false,sweeping:false},trail:[],particles:[],aiTimer:0,msgTimer:0,
  preShot:null,lastCallResult:'',paused:false,errors:[],shotClock:0};
window.addEventListener('error',e=>state.errors.push(String(e.message)));

// --- living ice: three melt lanes, re-read every end ---
function makeIce(end){
  const r=mulberry(9000+end*137);
  const lanes=[0,1,2].map(i=>({name:['north lane','centre lane','south lane'][i],
    friction:0.86+r()*0.34,curl:0.75+r()*0.6,gloss:r()}));
  return{baseFriction:58,lanes,
    laneAt(x,y){const t=(y-SHEET.y0)/(SHEET.y1-SHEET.y0);return lanes[t<0.36?0:t>0.64?2:1];},
    describe(){const fast=lanes.reduce((a,b)=>a.friction<b.friction?a:b);
      const curliest=lanes.reduce((a,b)=>a.curl>b.curl?a:b);
      return `Ice read, end ${end}: the ${fast.name} runs quickest; the ${curliest.name} curls hardest.`;}};
}
state.env=makeIce(1);

function resetMatch(){state.end=1;state.score={you:0,ai:0};state.callPts=0;state.hammer='you';startEnd();}
function startEnd(){
  state.stones=[];state.thrownThisEnd=0;state.trail=[];state.active=null;
  state.env=makeIce(state.end);
  state.turn=state.hammer==='you'?'ai':'you'; // hammer throws last
  state.mode='aim';state.power=0;
  say(state.env.describe()+(state.hammer==='you'?' You hold the hammer.':' The AI holds the hammer.'));
  updateHud(); maybeAiTurn();
}
function stonesLeft(team){const thrown=state.stones.filter(s=>s.team===team).length;return PER_END-thrown;}
function say(t){$('msg').textContent=t;}
let toastT=null;
function toast(t){const el=$('toast');el.textContent=t;el.style.opacity=1;clearTimeout(toastT);toastT=setTimeout(()=>el.style.opacity=0,1900);}
function updateHud(){
  $('hEnd').textContent=state.end+'/'+ENDS;$('hYou').textContent=state.score.you;$('hAi').textContent=state.score.ai;
  $('hHammer').textContent=(state.hammer==='you'?'YOU':'AI')+' 🔨';$('hCall').textContent=state.callPts;
  for(const team of['you','ai']){const box=$(team==='you'?'dotsYou':'dotsAi');box.innerHTML='';
    for(let i=0;i<PER_END;i++){const d=document.createElement('div');d.className='dot '+team+(i<PER_END-stonesLeft(team)?' spent':'');box.appendChild(d);}}
  document.querySelectorAll('#callbar [data-call]').forEach(b=>b.classList.toggle('sel',b.dataset.call===state.call));
  $('spinBtn').textContent=state.spin>0?'SPIN ⟳ IN (Q/E)':'SPIN ⟲ OUT (Q/E)';
}

// --- throwing ---
function throwStone(team,angle,speed,spin,call){
  const s={x:SHEET.hackX,y:SHEET.cy,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
    spin,team,moving:true,out:false,rot:0,travel:0,swept:false,id:state.stones.length};
  state.preShot={call,team,oppInHouse:state.stones.filter(o=>o.team!==team&&!o.out&&inHouse(o)).map(o=>o.id),
    oppOutBefore:state.stones.filter(o=>o.team!==team&&o.out).length};
  state.stones.push(s);state.active=s;state.thrownThisEnd++;state.mode='sliding';state.shotClock=0;
  playRelease();updateHud();
  say(team==='you'?`Away she goes — ${call} called. Sweep her home!`:'The AI stone is away…');
}
function playerThrow(){
  const speed=235+state.power*2.35; // 235..470 px/s
  throwStone('you',state.aimAngle,speed,state.spin*0.95,state.call);
  state.power=0;$('powerFill').style.width='0%';
}
function maybeAiTurn(){
  if(state.mode==='aim'&&state.turn==='ai'&&stonesLeft('ai')>0){state.mode='aiAim';state.aiTimer=1.15;}
}
function aiThrow(){
  const shot=chooseAiShot({stones:state.stones,end:state.end,thrownThisEnd:state.thrownThisEnd,
    stonesPerEnd:PER_END,env:state.env},rng);
  toast(aiCallLabel(shot.call));
  throwStone('ai',shot.angle,shot.speed,shot.spin,shot.call);
}
function judgeCalledShot(){
  const p=state.preShot,s=state.active;if(!p||!s)return;
  const oppNow=state.stones.filter(o=>o.team!==p.team);
  let made=false,why='';
  if(p.call==='draw'){made=!s.out&&inHouse(s);why=made?'Drawn into the house!':'The draw slides by.';}
  if(p.call==='guard'){made=!s.out&&s.x>SHEET.teeX-330&&s.x<SHEET.teeX-SHEET.houseR-6&&Math.abs(s.y-SHEET.cy)<120;
    why=made?'Guard posted, right on the centre line.':'That guard guards nothing.';}
  if(p.call==='takeout'){const removed=oppNow.filter(o=>o.out&&p.oppInHouse.includes(o.id)).length;
    made=removed>0;why=made?`TAKEOUT! ${removed} stone${removed>1?'s':''} blasted out.`:'The takeout whiffs.';}
  if(p.call==='freeze'){made=!s.out&&oppNow.some(o=>!o.out&&inHouse(o)&&Math.hypot(o.x-s.x,o.y-s.y)<SHEET.stoneR*2+7);
    why=made?'Frozen stone-to-stone. Beautiful.':'No freeze — a gap remains.';}
  if(p.team==='you'){if(made){state.callPts++;toast('CALLED IT! +1');playScore(false);}say(why);}
  else if(made)say('The AI makes its '+p.call+'.');
  state.lastCallResult=why;
}
function finishShot(){
  judgeCalledShot();state.active=null;
  if(state.thrownThisEnd>=PER_END*2){finishEnd();return;}
  state.turn=state.turn==='you'?'ai':'you';
  if(stonesLeft(state.turn)<=0)state.turn=state.turn==='you'?'ai':'you';
  state.mode='aim';updateHud();maybeAiTurn();
  if(state.mode==='aim')say(`End ${state.end} · your stone. ${stonesLeft('you')} left — call it, then throw.`);
}
function finishEnd(){
  const res=scoreEnd(state.stones);state.mode='endScore';
  let title,text;
  if(res.winner){state.score[res.winner]+=res.points;
    title=(res.winner==='you'?'YOU SCORE ':'AI SCORES ')+res.points;
    text=`Closest stone wins the end: ${res.points} point${res.points>1?'s':''} to ${res.winner==='you'?'you':'the AI skip'}. `+
      `Score — You ${state.score.you}, AI ${state.score.ai}. Hammer passes to ${res.winner==='you'?'the AI':'you'}.`;
    state.hammer=res.winner==='you'?'ai':'you';
    if(res.winner==='you'){playScore(res.points>=3);playCrowd();}
  }else{title='BLANK END';text=`No stone in the house. Nobody scores, and the hammer stays with ${state.hammer==='you'?'you':'the AI'}. `+
      `Score — You ${state.score.you}, AI ${state.score.ai}.`;}
  updateHud();
  if(state.end>=ENDS){finishMatch(title,text);return;}
  $('endTitle').textContent='END '+state.end+' — '+title;$('endText').textContent=text;
  $('nextBtn').textContent='END '+(state.end+1)+' →';$('endScr').classList.remove('hidden');
}
function finishMatch(lastTitle,lastText){
  state.mode='matchOver';
  const win=state.score.you>state.score.ai,tie=state.score.you===state.score.ai;
  $('endTitle').textContent=tie?'DEAD HEAT':win?'🏆 YOU TAKE THE TIDELINE CUP':'THE SKIP PREVAILS';
  $('endText').textContent=lastText+` Final — You ${state.score.you}, AI ${state.score.ai}, with ${state.callPts} called shot${state.callPts===1?'':'s'} made. `+
    (win?'The melt lanes bent your way. Champion of the sheet!':tie?'Honours even on the ice. Run it back?':'The AI read the ice better today. Run it back?');
  $('nextBtn').textContent='↻ PLAY AGAIN';$('endScr').classList.remove('hidden');
  if(win){playScore(true);playCrowd();}
}

// --- rendering: arena, sheet, house, stones, brush trail ---
const speckle=(()=>{const r=mulberry(4242),pts=[];for(let i=0;i<2600;i++)pts.push({x:r(),y:r(),a:0.04+r()*0.13,s:r()*1.8+0.5});return pts;})();
const crowd=(()=>{const r=mulberry(777),pts=[];for(let i=0;i<420;i++)pts.push({x:r()*1280,y:86+r()*46,c:['#28425f','#3a5a7d','#6b4a2f','#7d3a3a','#2f6b5a'][i%5],p:r()*6.28});return pts;})();
function roundRect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
function drawArena(t){
  const g=ctx.createLinearGradient(0,0,0,720);g.addColorStop(0,'#0a1c33');g.addColorStop(0.55,'#0d2745');g.addColorStop(1,'#061222');
  ctx.fillStyle=g;ctx.fillRect(0,0,1280,720);
  for(const c of crowd){ctx.fillStyle=c.c;ctx.beginPath();ctx.arc(c.x,c.y+Math.sin(t*2+c.p)*1.6,4.4,0,6.29);ctx.fill();
    ctx.fillRect(c.x-4,c.y+4+Math.sin(t*2+c.p)*1.6,8,7);}
  ctx.fillStyle='rgba(216,169,78,.92)';ctx.font='bold 17px Georgia';ctx.textAlign='center';
  ctx.fillText('✦  TIDELINE CURLING CLUB  ✦  EST. 1897  ✦  SHEET No.1  ✦',640,104);
  // boards
  ctx.fillStyle='#123a63';roundRect(SHEET.x0-26,SHEET.y0-26,(SHEET.x1-SHEET.x0)+52,(SHEET.y1-SHEET.y0)+52,26);ctx.fill();
  ctx.strokeStyle='#d8a94e';ctx.lineWidth=3;ctx.stroke();
}
function drawSheet(){
  const{x0,x1,y0,y1,cy,teeX,houseR}=SHEET;
  const g=ctx.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'#dceefb');g.addColorStop(0.5,'#f4fbff');g.addColorStop(1,'#cfe6f7');
  ctx.fillStyle=g;roundRect(x0,y0,x1-x0,y1-y0,18);ctx.fill();
  // melt lanes
  state.env.lanes.forEach((lane,i)=>{
    const ly=y0+(y1-y0)*(i/3),lh=(y1-y0)/3;
    const warm=lane.friction<0.98;
    ctx.fillStyle=warm?`rgba(120,190,235,${0.10+lane.gloss*0.13})`:`rgba(255,255,255,${0.05+lane.gloss*0.08})`;
    ctx.fillRect(x0+6,ly+3,x1-x0-12,lh-6);
    ctx.fillStyle='rgba(30,70,110,.5)';ctx.font='italic 12px Georgia';ctx.textAlign='left';
    ctx.fillText(`${lane.name} · ${warm?'quick':'heavy'}${lane.curl>1.12?' · curls hard':''}`,x0+16,ly+20);
  });
  for(const p of speckle){ctx.fillStyle=`rgba(90,140,190,${p.a})`;ctx.beginPath();ctx.arc(x0+p.x*(x1-x0),y0+p.y*(y1-y0),p.s,0,6.29);ctx.fill();}
  // lines: centre, hog lines, tee, back line
  ctx.strokeStyle='rgba(190,40,40,.55)';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(x0+10,cy);ctx.lineTo(x1-10,cy);ctx.stroke();
  ctx.strokeStyle='rgba(30,90,160,.7)';ctx.lineWidth=7;
  for(const hx of[372,teeX-houseR-96]){ctx.beginPath();ctx.moveTo(hx,y0+8);ctx.lineTo(hx,y1-8);ctx.stroke();}
  ctx.fillStyle='rgba(30,90,160,.75)';ctx.font='bold 12px Verdana';ctx.textAlign='center';
  ctx.fillText('HOG LINE',372,y0+24);ctx.fillText('HOG LINE',teeX-houseR-96,y0+24);
  ctx.strokeStyle='rgba(190,40,40,.6)';ctx.lineWidth=4;
  ctx.beginPath();ctx.moveTo(teeX+houseR+34,y0+8);ctx.lineTo(teeX+houseR+34,y1-8);ctx.stroke();
  ctx.beginPath();ctx.moveTo(teeX,y0+8);ctx.lineTo(teeX,y1-8);ctx.stroke();
  // hack
  ctx.fillStyle='#24384f';roundRect(SHEET.hackX-26,cy-9,44,18,6);ctx.fill();
  ctx.fillStyle='#d8a94e';ctx.font='bold 11px Verdana';ctx.fillText('HACK',SHEET.hackX-4,cy+34);
  drawHouse();
}
function drawHouse(){
  const{teeX,cy,houseR}=SHEET;
  const rings=[[houseR,'#1d6fb8'],[houseR*0.67,'#f7fbff'],[houseR*0.36,'#c62f22'],[17,'#f7fbff']];
  for(const[r,c]of rings){ctx.fillStyle=c;ctx.beginPath();ctx.arc(teeX,cy,r,0,6.29);ctx.fill();
    ctx.strokeStyle='rgba(20,50,90,.35)';ctx.lineWidth=2;ctx.stroke();}
  ctx.fillStyle='#10233c';ctx.beginPath();ctx.arc(teeX,cy,4,0,6.29);ctx.fill();
  ctx.fillStyle='rgba(16,35,60,.8)';ctx.font='bold 13px Georgia';ctx.textAlign='center';
  ctx.fillText('THE HOUSE',teeX,cy-houseR-14);
}
function drawTrail(){
  for(const p of state.trail){
    ctx.fillStyle=`rgba(150,215,250,${p.a})`;
    ctx.beginPath();ctx.ellipse(p.x,p.y,26,11,p.ang,0,6.29);ctx.fill();
    ctx.strokeStyle=`rgba(255,255,255,${p.a*0.9})`;ctx.lineWidth=2;
    for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(p.x-20,p.y+i*4);ctx.lineTo(p.x+20,p.y+i*4);ctx.stroke();}
  }
}
function drawStone(s,t){
  if(s.out)return;const r=SHEET.stoneR;
  ctx.fillStyle='rgba(10,30,55,.30)';ctx.beginPath();ctx.ellipse(s.x+4,s.y+7,r,r*0.82,0,0,6.29);ctx.fill();
  const g=ctx.createRadialGradient(s.x-6,s.y-7,3,s.x,s.y,r+2);
  g.addColorStop(0,'#9aa7b4');g.addColorStop(0.55,'#5d6b78');g.addColorStop(1,'#333f4a');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(s.x,s.y,r,0,6.29);ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1.6;ctx.stroke();
  const rr=mulberry(s.id*991+7);
  for(let i=0;i<26;i++){const a=rr()*6.29,d=rr()*(r-3);
    ctx.fillStyle=rr()<.5?'rgba(255,255,255,.35)':'rgba(0,0,0,.28)';
    ctx.beginPath();ctx.arc(s.x+Math.cos(a)*d,s.y+Math.sin(a)*d,1.1,0,6.29);ctx.fill();}
  // handle, coloured by team, rotates with curl
  ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.rot);
  ctx.fillStyle=s.team==='you'?'#c62f22':'#1d7fb8';
  roundRect(-11,-4.5,22,9,4.5);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.85)';ctx.beginPath();ctx.arc(0,0,3.4,0,6.29);ctx.fill();
  ctx.restore();
  if(state.active===s&&s.moving){ctx.strokeStyle='rgba(216,169,78,.85)';ctx.lineWidth=2.4;
    ctx.beginPath();ctx.arc(s.x,s.y,r+6+Math.sin(t*7)*1.6,0,6.29);ctx.stroke();}
}
function drawSweeper(x,y,team,phase){
  const col=team==='you'?'#c62f22':'#1d7fb8';
  ctx.fillStyle='rgba(10,30,55,.28)';ctx.beginPath();ctx.ellipse(x+3,y+16,15,6,0,0,6.29);ctx.fill();
  ctx.strokeStyle='#24384f';ctx.lineWidth=5;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x,y+2);ctx.lineTo(x-9,y+17);ctx.moveTo(x,y+2);ctx.lineTo(x+10,y+16);ctx.stroke();
  ctx.strokeStyle=col;ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(x,y-14);ctx.lineTo(x,y+3);ctx.stroke();
  ctx.fillStyle='#f0c8a0';ctx.beginPath();ctx.arc(x,y-20,7,0,6.29);ctx.fill();
  ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y-23,7.4,Math.PI,0);ctx.fill();
  const bx=x+22+Math.sin(phase)*7,by=y+14;
  ctx.strokeStyle='#8a5a2b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+4,y-8);ctx.lineTo(bx,by);ctx.stroke();
  ctx.fillStyle='#e8b13c';roundRect(bx-13,by-4,26,9,4);ctx.fill();
}
function drawAim(){
  if(state.mode!=='aim'||state.turn!=='you')return;
  const speed=235+Math.max(state.power,38)*2.35;
  const pred=predictPath(SHEET.hackX,SHEET.cy,state.aimAngle,speed,state.spin*0.95,state.env);
  pred.pts.forEach((p,i)=>{if(i%2)return;ctx.fillStyle=`rgba(198,47,34,${0.85-i/pred.pts.length*0.55})`;
    ctx.beginPath();ctx.arc(p.x,p.y,4.2,0,6.29);ctx.fill();});
  ctx.strokeStyle='#c62f22';ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(pred.end.x,pred.end.y,13,0,6.29);ctx.stroke();
  ctx.beginPath();ctx.moveTo(pred.end.x-17,pred.end.y);ctx.lineTo(pred.end.x+17,pred.end.y);
  ctx.moveTo(pred.end.x,pred.end.y-17);ctx.lineTo(pred.end.x,pred.end.y+17);ctx.stroke();
  drawStone({x:SHEET.hackX,y:SHEET.cy,team:'you',rot:0,id:99,out:false},performance.now()/1000);
  ctx.fillStyle='rgba(16,35,60,.85)';ctx.font='bold 14px Verdana';ctx.textAlign='left';
  ctx.fillText('CALL: '+state.call.toUpperCase()+'   SPIN: '+(state.spin>0?'IN ⟳':'OUT ⟲'),SHEET.hackX-40,SHEET.cy-92);
}
function drawParticles(dt){
  state.particles=state.particles.filter(p=>p.life>0);
  for(const p of state.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt;
    ctx.fillStyle=`rgba(230,245,255,${Math.min(1,p.life*2)})`;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.29);ctx.fill();}
}
function render(t,dt){
  drawArena(t);drawSheet();drawTrail();
  const sorted=[...state.stones].sort((a,b)=>a.y-b.y);
  for(const s of sorted)drawStone(s,t);
  drawAim();
  if(state.mode==='sliding'&&state.active&&state.active.moving){
    const s=state.active,sp=Math.hypot(s.vx,s.vy)||1,ux=s.vx/sp,uy=s.vy/sp;
    if(s.swept||state.brush.sweeping){
      drawSweeper(s.x+ux*46-uy*30,s.y+uy*46+ux*30,s.team,t*16);
      drawSweeper(s.x+ux*46+uy*30,s.y+uy*46-ux*30,s.team,t*16+2.4);
      ctx.fillStyle='rgba(16,35,60,.9)';ctx.font='bold 15px Verdana';ctx.textAlign='center';
      ctx.fillText('SWEEP! SWEEP!',s.x,s.y-58);
    }
  }
  drawParticles(dt);
  // score strip on the ice
  ctx.fillStyle='rgba(8,24,44,.88)';roundRect(396,574,488,42,12);ctx.fill();
  ctx.strokeStyle='#d8a94e';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='bold 17px Georgia';ctx.textAlign='center';
  ctx.fillText(`END ${state.end} of ${ENDS}   ·   YOU ${state.score.you} — ${state.score.ai} AI   ·   HAMMER: ${state.hammer.toUpperCase()}`,640,602);
}

// --- simulation loop ---
let lastTs=0,brushSndT=0;
function frame(ts){
  requestAnimationFrame(frame);
  const dt=Math.min(0.033,(ts-lastTs)/1000||0.016);lastTs=ts;
  if(!state.paused)update(dt);
  render(ts/1000,dt);
}
function update(dt){
  if(state.charging&&state.mode==='aim'&&state.turn==='you'){
    state.power+=state.chargeDir*dt*95;
    if(state.power>=100){state.power=100;state.chargeDir=-1;}
    if(state.power<=0){state.power=0;state.chargeDir=1;}
    $('powerFill').style.width=state.power+'%';
  }
  if(state.mode==='aiAim'){state.aiTimer-=dt;if(state.aiTimer<=0)aiThrow();}
  if(state.mode==='sliding'){
    state.shotClock+=dt;
    const s=state.active;
    // sweeping: brush held ahead of a player stone, or the AI sweeping its own
    let sweeping=false;
    if(s&&s.moving){
      if(s.team==='you'&&state.brush.down){
        const sp=Math.hypot(s.vx,s.vy)||1,ux=s.vx/sp,uy=s.vy/sp;
        const bx=s.x+ux*52,by=s.y+uy*52;
        sweeping=Math.hypot(state.brush.x-bx,state.brush.y-by)<150;
      }else if(s.team==='ai'){sweeping=Math.hypot(s.vx,s.vy)<150&&Math.hypot(s.x-SHEET.teeX,s.y-SHEET.cy)>170;}
    }
    state.brush.sweeping=sweeping;
    if(s)s.swept=sweeping;
    if(sweeping&&s){
      const sp=Math.hypot(s.vx,s.vy)||1;
      state.trail.push({x:s.x+s.vx/sp*40,y:s.y+s.vy/sp*40,ang:Math.atan2(s.vy,s.vx),a:0.5});
      if(state.trail.length>90)state.trail.shift();
      brushSndT-=dt;if(brushSndT<=0){playBrush();brushSndT=0.17;}
      for(let i=0;i<2;i++)state.particles.push({x:s.x+s.vx/sp*44+(rng()*30-15),y:s.y+s.vy/sp*44+(rng()*24-12),
        vx:rng()*70-35,vy:-40-rng()*60,r:1.6+rng()*2,life:0.55});
    }
    const events=[];
    const sub=3;
    for(let i=0;i<sub;i++){
      for(const st of state.stones)if(!st.out&&st.moving)stepStone(st,dt/sub,state.env);
      collideStones(state.stones,events);applySheetBounds(state.stones);
    }
    for(const e of events){playClack(e.power);
      for(let i=0;i<10;i++)state.particles.push({x:e.x,y:e.y,vx:rng()*180-90,vy:rng()*160-110,r:1.5+rng()*2.4,life:0.6});}
    // a stone that never reaches the far hog line is removed (hog-line rule), unless it hit something
    if(s&&!s.moving){
      if(s.x<teeHogX()&&state.thrownThisEnd>0&&s.travel>0&&!s.touched){/* keep: friendly club rules */}
      finishShot();
    }
    if(state.shotClock>14&&s){s.vx=s.vy=0;s.moving=false;finishShot();}
  }
  for(const p of state.trail)p.a=Math.max(0.10,p.a-dt*0.012);
}
function teeHogX(){return SHEET.teeX-SHEET.houseR-96;}

// --- input: mouse aim/charge/sweep, keyboard calls & spin ---
function canvasPos(e){const r=cv.getBoundingClientRect();
  return{x:(e.clientX-r.left)/r.width*1280,y:(e.clientY-r.top)/r.height*720};}
cv.addEventListener('mousemove',e=>{const p=canvasPos(e);state.brush.x=p.x;state.brush.y=p.y;
  if(state.mode==='aim'&&state.turn==='you'){
    let a=Math.atan2(p.y-SHEET.cy,Math.max(60,p.x-SHEET.hackX));
    state.aimAngle=Math.max(-0.30,Math.min(0.30,a));}});
cv.addEventListener('mousedown',e=>{initAudio();const p=canvasPos(e);state.brush.x=p.x;state.brush.y=p.y;state.brush.down=true;
  if(state.mode==='aim'&&state.turn==='you'&&!state.paused){state.charging=true;state.power=0;state.chargeDir=1;}});
window.addEventListener('mouseup',()=>{state.brush.down=false;
  if(state.charging){state.charging=false;if(state.mode==='aim'&&state.turn==='you')playerThrow();}});
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(k===' '){e.preventDefault();initAudio();state.brush.down=true;
    if(state.mode==='aim'&&state.turn==='you'&&!state.charging){state.charging=true;state.power=0;state.chargeDir=1;}}
  if(k==='q'){state.spin=-1;updateHud();}
  if(k==='e'){state.spin=1;updateHud();}
  const calls={'1':'draw','2':'guard','3':'takeout','4':'freeze'};
  if(calls[k]){state.call=calls[k];updateHud();say('Called: '+state.call.toUpperCase()+'. Now make it true.');}
  if(k==='arrowup')state.aimAngle=Math.max(-0.30,state.aimAngle-0.006);
  if(k==='arrowdown')state.aimAngle=Math.min(0.30,state.aimAngle+0.006);
  if(k==='p')togglePause();
  if(k==='r'){hideOverlays();resetMatch();}
  if(k==='m')toggleMuteUi();
});
window.addEventListener('keyup',e=>{if(e.key===' '){state.brush.down=false;
  if(state.charging){state.charging=false;if(state.mode==='aim'&&state.turn==='you')playerThrow();}}});
function hideOverlays(){$('titleScr').classList.add('hidden');$('endScr').classList.add('hidden');$('pauseScr').classList.add('hidden');}
function togglePause(){if(state.mode==='title')return;state.paused=!state.paused;
  $('pauseScr').classList.toggle('hidden',!state.paused);}
function toggleMuteUi(){initAudio();$('muteBtn').textContent=toggleMute()?'SOUND OFF':'SOUND ON';}
document.querySelectorAll('#callbar [data-call]').forEach(b=>b.addEventListener('click',()=>{
  state.call=b.dataset.call;updateHud();say('Called: '+state.call.toUpperCase()+'. Now make it true.');}));
$('spinBtn').addEventListener('click',()=>{state.spin*=-1;updateHud();});
$('muteBtn').addEventListener('click',toggleMuteUi);
$('playBtn').addEventListener('click',()=>{initAudio();hideOverlays();resetMatch();toast('END 1 — GOOD CURLING!');});
$('resumeBtn').addEventListener('click',togglePause);
$('nextBtn').addEventListener('click',()=>{hideOverlays();
  if(state.mode==='matchOver'){resetMatch();}else{state.end++;startEnd();toast('END '+state.end);}});

// --- screenshot staging (?shot=1..4): real scenes from the game's own state ---
function stageStone(team,x,y,rot){const s={x,y,vx:0,vy:0,spin:1,team,moving:false,out:false,rot:rot||0,travel:0,swept:false,id:state.stones.length};state.stones.push(s);return s;}
function stageTrail(x0,y0,x1,y1){for(let i=0;i<=16;i++){const t=i/16;
  state.trail.push({x:x0+(x1-x0)*t,y:y0+(y1-y0)*t+Math.sin(t*5)*7,ang:Math.atan2(y1-y0,x1-x0),a:0.16+t*0.34});}}
function stageShot(n){
  hideOverlays();state.end=n===4?4:2;state.score={you:n===4?5:3,ai:n===4?4:2};state.callPts=3;state.hammer='you';
  state.env=makeIce(state.end);state.stones=[];state.trail=[];
  if(n===1){ // title over a live house
    stageStone('you',1006,372,0.6);stageStone('ai',1048,404,2.1);stageStone('you',972,420,1.2);
    stageStone('ai',806,352,0.3);stageStone('you',700,398,2.8);
    stageTrail(430,404,950,386);state.mode='title';$('titleScr').classList.remove('hidden');
  }else if(n===2){ // aiming: predicted curl line, guard + house stones
    stageStone('ai',1018,378,1.1);stageStone('you',1052,414,2.4);stageStone('ai',788,366,0.5);
    state.mode='aim';state.turn='you';state.call='takeout';state.spin=1;state.aimAngle=-0.038;state.power=50;
    $('powerFill').style.width='50%';say('Called: TAKEOUT. The dotted line bends with the curl — release to strike.');
  }else if(n===3){ // mid-slide sweeping, brush trail polished behind
    stageStone('you',1004,368,0.9);stageStone('ai',1050,410,2.0);stageStone('ai',812,340,0.2);
    const s=stageStone('you',612,402,1.7);s.vx=210;s.vy=-16;s.moving=true;s.swept=true;
    state.active=s;state.mode='sliding';state.brush.down=true;state.brush.sweeping=true;state.brush.x=672;state.brush.y=392;
    stageTrail(300,414,600,404);say('SWEEP! Brushing polishes the lane — farther and straighter.');
  }else{ // final end, hammer stone counted, score on screen
    stageStone('you',1014,382,0.4);stageStone('you',1046,404,1.9);stageStone('ai',986,420,2.6);
    stageStone('ai',1076,360,0.8);stageStone('you',760,372,1.3);
    stageTrail(420,398,980,388);state.mode='aim';state.turn='you';state.call='draw';state.aimAngle=-0.018;state.power=46;$('powerFill').style.width='46%';
    toast('END 4 — HAMMER IN HAND');say('Final end. You lead 5–4 and hold the hammer. One draw seals the cup.');
  }
  state.thrownThisEnd=state.stones.length;updateHud();
}
const shot=params.get('shot');
if(shot)stageShot(Number(shot));else{state.mode='title';updateHud();}
window.__tideline={state,resetMatch,startEnd,playerThrow,stageShot,scoreEnd:()=>scoreEnd(state.stones)};
requestAnimationFrame(frame);
