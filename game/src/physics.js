// Curling stone physics: friction, curl, elastic collisions, sweeping lanes.
export const SHEET={x0:64,x1:1216,y0:148,y1:626,hackX:158,teeX:1022,cy:387,houseR:148,stoneR:17};
export function stoneSpeedForDistance(d,friction){return Math.sqrt(Math.max(0,2*friction*d));}
export function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
export function inHouse(s){return Math.hypot(s.x-SHEET.teeX,s.y-SHEET.cy)<=SHEET.houseR+SHEET.stoneR;}
export function stepStone(s,dt,env){
  const sp=Math.hypot(s.vx,s.vy); if(sp<=0)return;
  const lane=env.laneAt(s.x,s.y);
  let fric=env.baseFriction*lane.friction;
  if(s.swept){fric*=0.42;}
  const curl=(s.swept?0.32:1)*lane.curl*s.spin*17*Math.min(1,140/Math.max(sp,40));
  const px=-s.vy/sp,py=s.vx/sp;
  s.vx+=px*curl*dt; s.vy+=py*curl*dt;
  const ns=Math.max(0,sp-fric*dt), k=sp>0?ns/sp:0;
  s.vx*=k; s.vy*=k; s.x+=s.vx*dt; s.y+=s.vy*dt;
  s.rot+=s.spin*dt*1.7; s.travel+=ns*dt;
  if(ns<2.2){s.vx=0;s.vy=0;s.moving=false;}
}
export function collideStones(stones,events){
  for(let i=0;i<stones.length;i++)for(let j=i+1;j<stones.length;j++){
    const a=stones[i],b=stones[j]; if(a.out||b.out)continue;
    let dx=b.x-a.x,dy=b.y-a.y; const d=Math.hypot(dx,dy),min=SHEET.stoneR*2;
    if(d>0&&d<min){
      dx/=d;dy/=d; const push=(min-d)/2;
      a.x-=dx*push;a.y-=dy*push;b.x+=dx*push;b.y+=dy*push;
      const rvx=b.vx-a.vx,rvy=b.vy-a.vy,rel=rvx*dx+rvy*dy;
      if(rel<0){
        const imp=-(1+0.92)*rel/2;
        a.vx-=imp*dx;a.vy-=imp*dy;b.vx+=imp*dx;b.vy+=imp*dy;
        a.moving=b.moving=true; a.spin*=.55;b.spin*=.7;
        events.push({type:'hit',x:(a.x+b.x)/2,y:(a.y+b.y)/2,power:Math.abs(rel)});
      }
    }
  }
}
export function applySheetBounds(stones){
  for(const s of stones){
    if(s.out)continue;
    if(s.y<SHEET.y0+8||s.y>SHEET.y1-8||s.x>SHEET.x1+30||s.x<SHEET.x0-40){s.out=true;s.moving=false;s.vx=s.vy=0;}
  }
}
export function scoreEnd(stones){
  const live=stones.filter(s=>!s.out&&inHouse(s)).map(s=>({s,d:Math.hypot(s.x-SHEET.teeX,s.y-SHEET.cy)})).sort((a,b)=>a.d-b.d);
  if(!live.length)return{winner:null,points:0,ranked:[]};
  const w=live[0].s.team; let pts=0;
  for(const r of live){if(r.s.team!==w)break;pts++;}
  return{winner:w,points:pts,ranked:live};
}
export function predictPath(x,y,angle,speed,spin,env,steps=260){
  const s={x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,spin,moving:true,rot:0,travel:0,swept:false};
  const pts=[]; const ghost=[s];
  for(let i=0;i<steps;i++){stepStone(s,1/30,env); if(i%4===0)pts.push({x:s.x,y:s.y}); if(!s.moving||s.x>SHEET.x1)break;}
  return{pts,end:{x:s.x,y:s.y}};
}
