// Procedural WebAudio: stone rumble, brush swish, granite clack, crowd swell. No assets.
let ctx=null,master=null,muted=false;
export function initAudio(){ if(ctx)return; try{ctx=new(window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=0.5;master.connect(ctx.destination);}catch(e){} }
export function toggleMute(){muted=!muted;if(master)master.gain.value=muted?0:0.5;return muted;}
function noiseBuf(dur){const b=ctx.createBuffer(1,ctx.sampleRate*dur,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;}
function burst(freq,q,dur,gain,type='bandpass'){ if(!ctx||muted)return; const src=ctx.createBufferSource();src.buffer=noiseBuf(dur);
  const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
  const g=ctx.createGain();g.gain.setValueAtTime(gain,ctx.currentTime);g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+dur);
  src.connect(f);f.connect(g);g.connect(master);src.start();}
export function playClack(power){burst(2400,6,0.09,Math.min(.6,.12+power/500));burst(720,3,0.14,Math.min(.4,.08+power/700));}
export function playBrush(){burst(5200,1.2,0.16,0.10,'highpass');}
export function playRelease(){burst(300,1,0.5,0.16,'lowpass');}
export function playScore(big){ if(!ctx||muted)return; [523,659,784,big?1046:880].forEach((fr,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();
  o.type='triangle';o.frequency.value=fr;g.gain.setValueAtTime(0.0001,ctx.currentTime+i*0.11);
  g.gain.exponentialRampToValueAtTime(0.22,ctx.currentTime+i*0.11+0.03);g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+i*0.11+0.55);
  o.connect(g);g.connect(master);o.start(ctx.currentTime+i*0.11);o.stop(ctx.currentTime+i*0.11+0.6);});}
export function playCrowd(){burst(900,0.6,1.1,0.12);burst(1400,0.8,0.9,0.07);}
