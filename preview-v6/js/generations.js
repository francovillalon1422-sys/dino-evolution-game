export const growth=age=>.38+.62*Math.max(0,Math.min(1,age/90));
export function familyStep(nests,animals,dt,{limit=20,random=Math.random,createNest,removeNest,birth}){
 for(let i=nests.length-1;i>=0;i--){const n=nests[i];if(!animals.includes(n.parent)){removeNest(n);nests.splice(i,1);continue}n.time+=dt;if(n.time>=24&&animals.length<limit){birth(n);removeNest(n);nests.splice(i,1)}}
 if(nests.length>=2||animals.length>=limit-1)return;
 for(const a of animals){if(a.ally||a.type==='rival'||a.species==='ptera'||(a.age??0)<90||a.hunger<60||a.thirst<60)continue;a.breedWait=Math.max(0,(a.breedWait??35)-dt);if(a.breedWait>0||nests.some(n=>n.parent===a))continue;
 const mate=animals.find(b=>b!==a&&!b.ally&&b.species===a.species&&(b.age??0)>=90&&Math.hypot(a.x-b.x,a.y-b.y)<12);if(!mate)continue;
 a.breedWait=100;mate.breedWait=100;const n={parent:a,x:a.x,y:a.y,time:0};createNest(n);nests.push(n);break;
 }
}
