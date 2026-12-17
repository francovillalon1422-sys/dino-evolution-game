export const SKILLS={power:['Fuerza','+20% de daño por nivel'],armor:['Armadura','-12% de daño recibido por nivel'],recovery:['Recuperación','Regeneración en reposo']};
export const CHAPTERS=[
 {title:'I · Primeros pasos',text:'Visita 2 regiones y bebe agua.',goal:s=>s.visited.length>=2&&s.drinks>=1,reward:[45,35]},
 {title:'II · Huellas antiguas',text:'Encuentra 3 fósiles y alcanza nivel 2.',goal:(s,p)=>s.fossils>=3&&p.level>=2,reward:[80,55]},
 {title:'III · Dominio',text:'Conquista 2 territorios y alcanza nivel 3.',goal:(s,p)=>s.territories.length>=2&&p.level>=3,reward:[120,70]},
 {title:'IV · El guardián',text:'Derrota un Rival Ápex.',goal:s=>s.bosses>=1,reward:[200,90]},
 {title:'V · Legado',text:'Cría un descendiente y visita 6 regiones.',goal:s=>s.eggs>0&&(s.offspring>0||s.generation>1)&&s.visited.length>=6,reward:[300,100]}
];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createProgress(){return {skills:{power:0,armor:0,recovery:0},points:0,inventory:{food:0,water:0,fossil:0},chapter:0,kills:0}}
export function validProgress(s){return !!s&&Number.isInteger(s.points)&&s.points>=0&&s.points<=100&&Number.isInteger(s.chapter)&&s.chapter>=0&&s.chapter<=CHAPTERS.length&&Number.isInteger(s.kills)&&s.kills>=0&&s.kills<=1e7&&Object.keys(SKILLS).every(k=>Number.isInteger(s.skills?.[k])&&s.skills[k]>=0&&s.skills[k]<=3)&&['food','water','fossil'].every(k=>Number.isInteger(s.inventory?.[k])&&s.inventory[k]>=0&&s.inventory[k]<=99)}
export function allocate(s,key){if(!Object.hasOwn(SKILLS,key)||s.points<1||s.skills[key]>=3)return false;s.points--;s.skills[key]++;return true}
export function collectItem(s,key){if(!Object.hasOwn(s.inventory,key))return false;s.inventory[key]=clamp(s.inventory[key]+1,0,99);return true}
export function consumeItem(s,key){if(!['food','water'].includes(key)||s.inventory[key]<1)return false;s.inventory[key]--;return true}
export function enemyHP(level,boss=false){return boss?220:35+level*26}
export function attackDamage(level,skill=0,special=false){return Math.round((19+level*11)*(1+skill*.2)*(special?1.65:1))}
export function incomingDamage(level,armor=0,boss=false){return Math.max(5,Math.round((boss?37:12+level*5)*(1-armor*.12)))}
export function hitPlayer(hp,lives,damage){hp=clamp(hp-damage,0,100);if(hp===0){lives=Math.max(0,lives-1);hp=lives>0?100:0}return {hp,lives}}
export function advanceCampaign(s,p,grant){const c=CHAPTERS[s.progress.chapter];if(!c||!c.goal(s,p))return false;s.progress.chapter++;s.progress.points=Math.min(100,s.progress.points+1);grant(...c.reward);return true}
