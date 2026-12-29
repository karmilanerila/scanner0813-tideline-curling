// AI skip: reads the house, chooses draw / guard / takeout / freeze, aims with human error.
import {SHEET,inHouse,stoneSpeedForDistance} from './physics.js';
export function chooseAiShot(state,rng){
  const mine=state.stones.filter(s=>!s.out&&s.team==='ai');
  const theirs=state.stones.filter(s=>!s.out&&s.team==='you'&&inHouse(s))
    .sort((a,b)=>Math.hypot(a.x-SHEET.teeX,a.y-SHEET.cy)-Math.hypot(b.x-SHEET.teeX,b.y-SHEET.cy));
  const myBest=mine.filter(inHouse).sort((a,b)=>Math.hypot(a.x-SHEET.teeX,a.y-SHEET.cy)-Math.hypot(b.x-SHEET.teeX,b.y-SHEET.cy))[0];
  const lastStone=state.thrownThisEnd>=state.stonesPerEnd*2-1;
  let call='draw',tx=SHEET.teeX-8,ty=SHEET.cy+(rng()*36-18),extra=0;
  if(theirs.length&&(!myBest||Math.hypot(theirs[0].x-SHEET.teeX,theirs[0].y-SHEET.cy)<Math.hypot(myBest.x-SHEET.teeX,myBest.y-SHEET.cy))){
    if(rng()<0.72||lastStone){call='takeout';tx=theirs[0].x;ty=theirs[0].y;extra=118;}
    else{call='freeze';tx=theirs[0].x-36;ty=theirs[0].y;extra=6;}
  }else if(myBest&&rng()<0.55){call='guard';tx=SHEET.teeX-238;ty=SHEET.cy+(myBest.y-SHEET.cy)*0.55;extra=-8;}
  else if(mine.length===0&&rng()<0.3){call='guard';tx=SHEET.teeX-252;ty=SHEET.cy+(rng()*70-35);}
  const skill=0.55+state.end*0.09; // sharper in later ends
  const angleErr=(rng()*2-1)*0.011*(1.25-skill);
  const powerErr=1+(rng()*2-1)*0.045*(1.25-skill);
  const dx=tx-SHEET.hackX,dy=ty-SHEET.cy;
  const dist=Math.hypot(dx,dy)+extra;
  const speed=stoneSpeedForDistance(Math.max(120,dist),state.env.baseFriction)*powerErr;
  const spin=(rng()<0.5?-1:1)*(0.55+rng()*0.5);
  // aim off-line so curl bends the stone back onto target
  const angle=Math.atan2(dy,dx)-spin*0.019+angleErr;
  return{call,angle,speed,spin,target:{x:tx,y:ty}};
}
export function aiCallLabel(call){return{draw:'AI calls the draw',guard:'AI posts a guard',takeout:'AI calls the takeout!',freeze:'AI tries the freeze'}[call]||'AI throws';}
