import {HERBIVORES,FLYING} from './catalog.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function ecology(e,all,p,def,dt,resources,playerSpecies,rng=Math.random){
 const herb=HERBIVORES.includes(e.species),fly=FLYING.includes(e.species);
 e.age=(e.age??90)+dt;e.hunger=clamp((e.hunger??65)-dt*.55,0,100);e.thirst=clamp((e.thirst??75)-dt*.7,0,100);e.energy=clamp((e.energy??85)-dt*.4,0,100);
 e.think=(e.think??0)-dt;if(e.think<=0){e.think=.5+rng()*.5;let target=null,mode='Migrando',flee=false;
 const nearest=(list,range)=>list.reduce((best,a)=>dist(e,a)<(best?dist(e,best):range)?a:best,null);
 const child=all.find(a=>a.parent===e&&a.age<90&&dist(a,e)<12);const danger=child&&all.find(a=>a!==e&&a!==child&&!HERBIVORES.includes(a.species)&&a.species!==e.species&&dist(a,child)<7);
 const threat=nearest(all.filter(a=>a!==e&&!HERBIVORES.includes(a.species)&&!FLYING.includes(a.species)&&a.radius>e.radius*.8),10);
 if(danger){target=danger;mode='Protegiendo'}
 else if(herb&&threat){target=threat;mode='Huyendo';flee=true}
 else if(herb&&!HERBIVORES.includes(playerSpecies)&&dist(e,p)<8){target=p;mode='Huyendo';flee=true}
 else if(e.parent&&all.includes(e.parent)&&e.age<90){target=e.parent;mode='Familia'}
 else if(e.thirst<55&&(target=nearest(resources.filter(a=>a.kind==='water'&&!a.cooldown),30)))mode='Bebiendo';
 else if(herb&&e.hunger<65&&(target=nearest(resources.filter(a=>a.kind==='food'&&!a.cooldown),30)))mode='Comiendo';
 else if(!herb&&!fly&&e.hunger<80&&(target=nearest(all.filter(a=>a!==e&&!a.ally&&HERBIVORES.includes(a.species)&&a.radius<e.radius*1.25),20)))mode='Cazando';
 else if(e.energy<35)mode='Descansando';
 else if(herb&&(target=nearest(all.filter(a=>a!==e&&a.species===e.species&&a.radius>=e.radius),20)))mode='Manada';
 e.behavior=mode;e.target=target;e.flee=flee;if(!target&&mode==='Migrando')e.heading=(e.heading??Math.atan2(e.vy,e.vx))+(rng()-.5)*.6;
 }
 let speed=def.speed*.65,angle=e.heading??0;const target=e.target;
 if(e.behavior==='Descansando'){speed=0;e.energy=clamp(e.energy+dt*5,0,100)}
 else if(target){const d=dist(e,target);angle=Math.atan2(target.y-e.y,target.x-e.x)+(e.flee?Math.PI:0);if(e.flee||e.behavior==='Cazando')speed=def.speed;else if(d<3){speed=0;if(e.behavior==='Bebiendo')e.thirst=clamp(e.thirst+dt*12,0,100);if(e.behavior==='Comiendo')e.hunger=clamp(e.hunger+dt*10,0,100)}}
 if(e.adultRadius)speed*=.65+.35*Math.min(1,e.age/90);
 const k=Math.min(1,dt*3);e.vx+=(Math.cos(angle)*speed-e.vx)*k;e.vy+=(Math.sin(angle)*speed-e.vy)*k;
 e.altitude=fly?Math.max(1.5,5+2*Math.sin(e.age*.3)):0;
}
