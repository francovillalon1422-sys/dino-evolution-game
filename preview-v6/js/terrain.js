// Shared heightfield: visual geometry and gameplay use the same coordinate system.
export function makeTerrain(width,height){
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const riverDistance=(x,z)=>Math.abs(z-45*Math.sin(x*.018)-20*Math.cos(x*.039));
 const outside=(x,z)=>Math.abs(x)>width/2+55||Math.abs(z)>height/2+55;
 const river=(x,z)=>outside(x,z)&&riverDistance(x,z)<5;
 const ocean=(x,z)=>(x>width/6&&z>0&&x<width/2&&z<height/2)||river(x,z);
 function raw(x,z){
  const coast=smooth((x-width/6)/8)*smooth(z/8);
  const edge=smooth(Math.min(width/2-x,height/2-z)/8);
  const mountain=smooth((x-width/6+10)/20)*smooth((-z+4)/20);
  const snow=smooth((-x-width/6+8)/20)*smooth(z/18);
  const hills=1.1+.8*Math.sin(x*.105+Math.cos(z*.1))+.6*Math.cos(z*.14-x*.05);
  const ridges=(.5+.5*Math.sin(x*.18+z*.11))*(.5+.5*Math.cos(z*.19-x*.07));
  const land=hills+mountain*(2+6*ridges)+snow*(1.5+3*ridges);
  const blend=coast*edge;
  return land*(1-blend)+(-5.5+1.2*Math.sin(x*.12)*Math.cos(z*.14))*blend;
 }
 const nx=100,nz=76,gw=width+60,gh=height+60,dx=gw/nx,dz=gh/nz;
 const grid=Float32Array.from({length:(nx+1)*(nz+1)},(_,i)=>raw((i%(nx+1))*dx-gw/2,Math.floor(i/(nx+1))*dz-gh/2));
 // Three PlaneGeometry triangulates each quad along the bottom-left/top-right diagonal.
 function heightAt(x,z){if(Math.abs(x)>gw/2||Math.abs(z)>gh/2){const a=clamp(x,-gw/2,gw/2),b=clamp(z,-gh/2,gh/2),d=Math.hypot(x-a,z-b),mix=smooth(d/25),outer=2.8+2.2*Math.sin(x*.038)*Math.cos(z*.045)+1.7*Math.sin((x+z)*.075)+3*Math.pow(Math.max(0,Math.sin(x*.019-z*.025)),3);const channel=outside(x,z)?smooth((9-riverDistance(x,z))/5):0;return heightAt(a,b)*(1-mix)+(outer*(1-channel)-2.2*channel)*mix}const gx=clamp((x+gw/2)/dx,0,nx),gz=clamp((z+gh/2)/dz,0,nz),i=Math.min(nx-1,Math.floor(gx)),j=Math.min(nz-1,Math.floor(gz)),u=gx-i,v=gz-j;
 const a=grid[j*(nx+1)+i],b=grid[(j+1)*(nx+1)+i],c=grid[(j+1)*(nx+1)+i+1],d=grid[j*(nx+1)+i+1];return u+v<=1?a+u*(d-a)+v*(b-a):c+(1-u)*(b-c)+(1-v)*(d-c)}
 function surface(x,z){return ocean(x,z)?Math.max(0,heightAt(x,z)):heightAt(x,z)}
 function grade(x,z,vx,vz){const mag=Math.hypot(vx,vz);if(mag<.001)return 1;const ahead=heightAt(x+vx/mag*1.5,z+vz/mag*1.5),here=heightAt(x,z);return clamp(1-(ahead-here)*.23,.58,1.15)}
 return {width,height,nx,nz,gw,gh,grid,heightAt,surface,ocean,river,grade};
}
export function createSoundscape(){
 let ctx=null,master=null,noise=null,wind=null,windFilter=null,enabled=true,stepClock=0;
 function init(c,m){if(ctx)return;ctx=c;master=m;const n=ctx.sampleRate*2;noise=ctx.createBuffer(1,n,ctx.sampleRate);const data=noise.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=(v+(Math.random()*2-1)*.07)/1.07;data[i]=v*3}const src=ctx.createBufferSource();src.buffer=noise;src.loop=true;windFilter=ctx.createBiquadFilter();windFilter.type='lowpass';windFilter.frequency.value=500;wind=ctx.createGain();wind.gain.value=0;src.connect(windFilter).connect(wind).connect(master);src.start()}
 function pulse(freq,duration,volume,kind='lowpass',end=freq){if(!ctx||!enabled)return;const t=ctx.currentTime,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=noise;filter.type=kind;filter.frequency.setValueAtTime(freq,t);filter.frequency.exponentialRampToValueAtTime(Math.max(25,end),t+duration);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(volume,t+Math.min(.04,duration/3));g.gain.exponentialRampToValueAtTime(.001,t+duration);src.connect(filter).connect(g).connect(master);src.start(t);src.stop(t+duration)}
 function roar(species){const big=['rex','giga','brachio','spino','mosa','krono'].includes(species);pulse(big?190:640,big?1.15:.52,big?.65:.4,'bandpass',big?75:220)}
 function tick(dt,{running,speed,weather,wet,airborne}){if(!ctx)return;wind.gain.setTargetAtTime(running?(weather==='Tormenta'?.17:wet?.09:.035):0,ctx.currentTime,.35);windFilter.frequency.setTargetAtTime(wet?200:weather==='Tormenta'?1100:480,ctx.currentTime,.25);if(!running||airborne||speed<2){stepClock=0;return}stepClock+=dt;if(stepClock>Math.max(.19,.65-speed*.033)){stepClock=0;pulse(wet?850:130,.16,wet?.2:.28,'lowpass',wet?350:48)}}
 return {init,tick,roar};
}
