// Rex Evolution: survival rules, local progress and world presentation.
// No external services; the arcade engine stays in index.html.
export const REGIONS = [
  {key:'selva', name:'Selva', thirst:1, food:1},
  {key:'desierto', name:'Desierto', thirst:1.6, food:0.65},
  {key:'montana',name:'Montaña',thirst:1.1,food:.85},
  {key:'nevado', name:'Nevado', thirst:0.8, food:0.7},
  {key:'pantano', name:'Pantano', thirst:0.65, food:1.2},
  {key:'oceano',name:'Océano',thirst:.6,food:1.15}
];
export const MODES = {
  arcade:'Arcade original', survival:'Supervivencia', sandbox:'Exploración libre', extinction:'Extinción', story:'Historia: legado', arena:'Arena', spectator:'Observador'
};
import {ecology} from './ecosystem.js';
import { CATALOG, HERBIVORES, SPECIES_KEYS, AQUATIC, FLYING, seeded } from './catalog.js';
import {createProgress,validProgress,allocate,collectItem,consumeItem,CHAPTERS,SKILLS,advanceCampaign} from './progression.js';
const SAVE='rexPreviewV6.world.checkpoint.v2', RECORD='rexPreviewV6.world.records.v1', ACH='rexPreviewV6.world.achievements.v1';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
const remove=key=>{try{localStorage.removeItem(key)}catch{}};
const finite=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
export function regionAt(x,y,w,h){return REGIONS[(y>=h/2?3:0)+Math.min(2,Math.max(0,Math.floor(x/w*3)))]}
export function newRun(mode,species){
  return {mode,species,hunger:100,thirst:100,stamina:100,age:0,food:0,drinks:0,events:0,visited:[],mutation:'',generation:1,eggs:0,offspring:0,fossils:0,bosses:0,nest:null,storyDone:false,progress:createProgress(),territories:[],seed:Math.floor(Math.random()*4294967296),weather:'Despejado',weatherLeft:32,damageClock:0};
}
export function tickNeeds(s,dt,region,moving){
  if(['sandbox','arena','spectator'].includes(s.mode))return;
  const harsh=s.mode==='extinction'?1.4:1;
  s.hunger=clamp(s.hunger-dt*0.37*harsh/region.food,0,100);
  s.thirst=clamp(s.thirst-dt*0.48*harsh*region.thirst*(s.weather==='Sequía'?1.7:1),0,100);
  s.stamina=clamp(s.stamina+dt*(moving?-1.7:7),0,100);
}
export function checkpointValid(c,w,h){
  return !!c&&c.version===1&&['survival','sandbox','extinction','story','arena','spectator'].includes(c.mode)&&SPECIES_KEYS.includes(c.species)&&
    Number.isInteger(c.level)&&c.level>=1&&c.level<=4&&Number.isInteger(c.lives)&&c.lives>=1&&c.lives<=3&&
    finite(c.x,-1e7,1e7)&&finite(c.y,-1e7,1e7)&&finite(c.xp,0,1e9)&&finite(c.score,0,1e9)&&
    ['hunger','thirst','stamina'].every(k=>finite(c[k],0,100))&&finite(c.age,0,1e8)&&
    ['food','drinks','events'].every(k=>finite(c[k],0,1e8))&&Array.isArray(c.visited)&&c.visited.every(k=>REGIONS.some(r=>r.key===k))&&
    ['', 'Resistencia', 'Agilidad', 'Metabolismo'].includes(c.mutation)&&
    Number.isInteger(c.generation)&&c.generation>=1&&['eggs','offspring','fossils','bosses'].every(k=>finite(c[k],0,1e8))&&
    (c.nest===null||(c.nest&&finite(c.nest.x,-1e7,1e7)&&finite(c.nest.y,-1e7,1e7)&&finite(c.nest.progress,0,30)))&&Array.isArray(c.territories)&&c.territories.every(k=>REGIONS.some(r=>r.key===k))&&finite(c.seed,0,4294967295)&&finite(c.hp,0.000001,100)&&validProgress(c.progress);
}
export function createWorld({THREE,scene,container,width,height,worldX,worldZ,hemiLight,sunLight,applyBiome,biomes,obstacles=[],heightAt=()=>0,waterAt=null}){
  let state=null, region=null, resources=[], scenery=[], allyCount=0, hudClock=0, saveClock=0, lastMessage='', messageLeft=0,nestMesh=null,hazard=null,scentLeft=0;
  let earned=read(ACH,{});const achievements={explorer:'Explorador',fossil:'Paleontólogo',parent:'Primera cría',apex:'Dominante',survivor:'Superviviente'};
  function unlock(k){if(['sandbox','spectator'].includes(state?.mode))return;if(!earned[k]){earned[k]=true;write(ACH,earned);notify('Logro: '+achievements[k])}}
  const overlay=document.getElementById('start-screen');
  const options=document.createElement('div');
  options.className='world-options';
  options.innerHTML='<label for="world-mode">Modo de juego</label><select id="world-mode"><option value="arcade">Arcade original</option><option value="survival">Supervivencia</option><option value="sandbox">Exploración libre</option><option value="extinction">Extinción</option><option value="story">Historia: legado</option><option value="arena">Arena de combate</option><option value="spectator">Observador</option></select><small id="world-description"></small><button type="button" id="world-resume" class="world-button">Continuar partida</button><details><summary>Guía de especies y logros</summary><p><b>Rex:</b> depredador de gran fuerza. <b>Velocirraptor:</b> cazador ágil. <b>Triceratops:</b> herbívoro con cuernos defensivos. El crecimiento y las mutaciones de este juego son ficticios.</p><p>Spinosaurus: cazador semiacuático. Ankylosaurus: herbívoro acorazado. Brachiosaurus: herbívoro de cuello largo. Pteranodon: reptil volador, no dinosaurio.</p><p id="world-record"></p><p id="world-achievements"></p><p id="world-collection"></p></details>';
  overlay.insertBefore(options,document.getElementById('start-btn'));
  const modeSelect=options.querySelector('select'), resume=options.querySelector('#world-resume');
  const hud=document.createElement('section');
  hud.className='world-hud';hud.hidden=true;
  hud.innerHTML='<div class="world-location"></div><div class="frontier-nav" style="font-size:10px;color:#c3dfc6"></div><div class="world-map" aria-label="Mapa de regiones"><span>Selva</span><span>Desierto</span><span>Montaña</span><span>Nevado</span><span>Pantano</span><span>Océano</span><i></i></div><div class="world-meters"><span>🍖 <b data-meter="hunger"></b></span><span>💧 <b data-meter="thirst"></b></span><span>⚡ <b data-meter="stamina"></b></span></div><div class="world-mission"></div><div class="world-message" aria-live="polite"></div><div class="world-actions"><button type="button" data-action="save">Guardar</button><button type="button" data-action="menu">Menú</button><button type="button" data-action="mutation" hidden>Mutar</button><button type="button" data-action="nest" hidden>Nido</button><button type="button" data-action="scent">Olfato</button><button type="button" data-action="pack">Manada</button><button type="button" data-action="territory">Territorio</button><button type="button" data-action="journal">Diario</button></div>';
  container.appendChild(hud);
  const journal=document.createElement('section');journal.className='journal-panel';journal.hidden=true;journal.setAttribute('aria-label','Diario de evolución');journal.innerHTML='<header><h2>Diario de evolución</h2><button type="button" data-close>Cerrar</button></header><div data-chapter></div><h3>Inventario</h3><div data-inventory></div><h3>Árbol de habilidades</h3><p data-points></p><div data-skills></div>';container.appendChild(journal);
  function showJournal(){if(!state)return;const p=state.progress;journal.hidden=false;journal.querySelector('[data-chapter]').textContent=state.mode==='story'?(CHAPTERS[p.chapter]?CHAPTERS[p.chapter].title+' — '+CHAPTERS[p.chapter].text:'Campaña completada'):'Progreso · '+p.kills+' victorias';journal.querySelector('[data-points]').textContent=p.points+' puntos disponibles';journal.querySelector('[data-inventory]').innerHTML=['food','water','fossil'].map(k=>'<div>'+({food:'Alimento',water:'Agua',fossil:'Fósiles'})[k]+': '+p.inventory[k]+(k==='fossil'?'':' <button type="button" data-use="'+k+'" '+(p.inventory[k]===0?'disabled':'')+'>Usar</button>')+'</div>').join('');journal.querySelector('[data-skills]').innerHTML=Object.entries(SKILLS).map(([k,v])=>'<div><b>'+v[0]+' '+p.skills[k]+'/3</b><small>'+v[1]+'</small><button type="button" data-skill="'+k+'" '+(p.points<1||p.skills[k]>=3?'disabled':'')+'>Mejorar</button></div>').join('')}
  journal.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!state)return;if(b.hasAttribute('data-close')){journal.hidden=true;return}if(b.dataset.skill&&allocate(state.progress,b.dataset.skill))showJournal();if(b.dataset.use&&consumeItem(state.progress,b.dataset.use)){const key=b.dataset.use==='food'?'hunger':'thirst';state[key]=clamp(state[key]+35,0,100);showJournal()}});
  const style=document.createElement('style');
  style.textContent='.world-options{width:min(100%,560px);display:grid;gap:6px;padding:10px;border:1px solid #56765a;border-radius:12px;background:#162b21;text-align:left;font-size:13px}.world-options select,.world-button,.world-actions button{font:inherit;color:#fff;background:#244b36;border:1px solid #729b79;border-radius:8px;padding:7px;cursor:pointer}.world-options small{color:#b6d3bc}.world-options details p{font-size:12px;margin:5px 0}.world-hud{position:absolute;top:88px;left:8px;z-index:6;width:min(310px,84vw);padding:8px;background:#102017dc;color:#efffe9;border:1px solid #64836a;border-radius:9px;font-size:12px;pointer-events:none}.world-hud[hidden],.world-actions button[hidden],.world-button[hidden]{display:none}.world-map{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:2px;width:150px;height:44px;float:right;margin-left:5px;font-size:9px}.world-map span{background:#38563b;border-radius:3px;text-align:center;padding:2px}.world-map span:nth-child(2){background:#80673f}.world-map span:nth-child(3){background:#657b87}.world-map span:nth-child(4){background:#3f6155}.world-map i{position:absolute;width:7px;height:7px;border-radius:50%;background:#fff;border:1px solid #111;transform:translate(-50%,-50%)}.world-meters,.world-actions{display:flex;gap:8px;flex-wrap:wrap;margin:5px 0}.world-meters span{background:#263e31;border-radius:5px;padding:4px}.world-message{color:#ffd76d;min-height:15px}.world-actions button{pointer-events:auto;font-size:12px;padding:5px 9px;touch-action:manipulation}@media(max-width:520px){.world-hud{top:76px;font-size:11px;width:min(280px,85vw);padding:5px}.world-options{padding:6px}.world-actions button{font-size:11px}}';
  document.head.appendChild(style);
  function refreshMenu(){
    const descriptions={arcade:'Reglas originales, combos y récord clásico.',survival:'Busca agua y alimento, explora regiones y desarrolla tu especie.',sandbox:'Explora sin perder vidas ni competir por récords.',extinction:'Necesidades más exigentes y eventos ambientales frecuentes.',story:'Explora, encuentra fósiles y cría una nueva generación.',arena:'Combate contra rivales sin necesidades de alimento ni agua.',spectator:'Observa a los animales sin intervenir en la simulación.'};
    options.querySelector('#world-description').textContent=descriptions[modeSelect.value];
    resume.hidden=!checkpointValid(read(SAVE,null),width,height);
    const records=read(RECORD,{});
    options.querySelector('#world-record').textContent=['survival','extinction','story','arena'].map(m=>MODES[m]+': '+Math.round(records?.[m]?.seconds||0)+' s / '+(records?.[m]?.score||0)+' puntos').join(' · ');
    options.querySelector('#world-collection').textContent='Especies jugadas: '+read('rexPreviewV6.collection',[]).length+'/25';
    const earned=read(ACH,{});options.querySelector('#world-achievements').textContent='Logros: '+Object.keys(achievements).filter(k=>earned[k]).map(k=>achievements[k]).join(' · ');
  }
  modeSelect.addEventListener('change',refreshMenu);refreshMenu();
  function notify(text){lastMessage=text;messageLeft=4;hud.querySelector('.world-message').textContent=text}
  function disposeMesh(m){if(m){scene.remove(m);m.geometry.dispose();m.material.dispose()}}
  function disposeResources(){for(const m of scenery)disposeMesh(m);scenery=[];allyCount=0;for(const r of resources)disposeMesh(r.mesh);resources=[];disposeMesh(nestMesh);nestMesh=null;disposeMesh(hazard?.mesh);hazard=null;scentLeft=0}
  function showNest(){disposeMesh(nestMesh);nestMesh=null;if(!state?.nest)return;nestMesh=new THREE.Mesh(new THREE.TorusGeometry(2.1,.35,6,18),new THREE.MeshStandardMaterial({color:0x97632c}));nestMesh.rotation.x=-Math.PI/2;nestMesh.position.set(worldX(state.nest.x),heightAt(state.nest.x,state.nest.y)+.35,worldZ(state.nest.y));scene.add(nestMesh)}
  function buildNest(p){if(!state||p.level<3||state.nest||state.offspring>0||state.hunger<35){notify('Necesitas nivel 3, alimento y no tener crías');return}state.hunger-=20;state.eggs++;state.nest={x:p.x,y:p.y,progress:0};showNest();notify('Nido creado: permanece cerca durante 30 segundos')}
  function inherit(p){if(!state||state.offspring<1)return false;state.offspring--;state.generation++;if(!state.mutation)state.mutation=['Resistencia','Agilidad','Metabolismo'][Math.floor(Math.random()*3)];state.hunger=75;state.thirst=75;state.stamina=100;state.nest=null;showNest();notify('Tu descendiente continúa el linaje');return true}
  function scent(p){if(!state)return;scentLeft=8;const near=resources.filter(r=>r.cooldown===0).sort((a,b)=>distance(a,p)-distance(b,p))[0];if(near)notify('Recurso próximo: '+({water:'agua',food:'vegetación',fossil:'fósil'})[near.kind]+' · '+Math.round(distance(p,near))+' m')}
  function eventHazard(p){disposeMesh(hazard?.mesh);const x=p.x+(Math.random()-.5)*16,y=p.y+(Math.random()-.5)*16;const mesh=new THREE.Mesh(new THREE.CylinderGeometry(6,6,.07,24),new THREE.MeshStandardMaterial({color:0xfe572a,transparent:true,opacity:.45,emissive:0x6d1700}));mesh.position.set(worldX(x),heightAt(x,y)+.1,worldZ(y));scene.add(mesh);hazard={x,y,mesh,left:4};notify('¡Alerta de impacto! Sal del círculo rojo')}
  function makeResource(kind,x,y){
    const water=kind==='water', fossil=kind==='fossil';
    const mesh=new THREE.Mesh(water?new THREE.CylinderGeometry(2.7,2.7,0.08,16):fossil?new THREE.OctahedronGeometry(0.65):new THREE.IcosahedronGeometry(0.9,0),
      new THREE.MeshStandardMaterial({color:water?0x36b8e8:fossil?0xe8d5a8:0x8cce3b,emissive:water?0x064b66:0x132309,roughness:water?0.25:0.85}));
    mesh.position.set(worldX(x),heightAt(x,y)+(water?.07:.65),worldZ(y));scene.add(mesh);
    resources.push({kind,x,y,mesh,cooldown:0,radius:water?2.7:1.3});
  }
  function populate(){
    const rng=seeded(state.seed);
    for(let row=0;row<2;row++)for(let col=0;col<3;col++){
      const cx=width*(col+0.5)/3,cy=height*(row*.5+.25),r=REGIONS[row*3+col];
      // Ocean and decorative vegetation are rendered by the graphics module.
      for(const [kind,ox,oy] of [['water',-8,-6],['food',8,6],['food',-8,8],['fossil',8,-7]]){
        let x=cx+ox+(rng()-.5)*6,y=cy+oy+(rng()-.5)*6;
        for(let i=0;i<8&&obstacles.some(o=>Math.hypot(x-o.x,y-o.y)<o.radius+3);i++){x=clamp(x+3,4,width-4);y=clamp(y+2,4,height-4)}
        makeResource(kind,x,y);
      }
    }
  }
  function resetLighting(){hemiLight.intensity=.95;sunLight.intensity=1.15;scene.fog.near=40;scene.fog.far=95}
  const collectionKey='rexPreviewV6.collection';
  function start(mode,species,checkpoint=null){
    journal.hidden=true;disposeResources();resetLighting();region=null;hudClock=0;saveClock=0;lastMessage='';messageLeft=0;
    state=mode==='arcade'?null:newRun(mode,species);
    hud.hidden=!state;
    if(!state)return;
    if(mode!=='spectator'){const seen=read(collectionKey,[]);if(!seen.includes(species)){seen.push(species);write(collectionKey,seen)}}
    if(checkpoint&&checkpointValid(checkpoint,width,height)){
      for(const key of ['hunger','thirst','stamina','age','food','drinks','events','visited','mutation','generation','eggs','offspring','fossils','bosses','nest','storyDone','territories','seed','progress'])state[key]=checkpoint[key];
    }
    frontierKey='';populate();showNest();notify('Busca agua azul y alimento verde. Los fósiles brillantes dan experiencia.');
  }
  let frontierKey='';
  function frontierResources(p){const i=Math.floor(p.x/40),j=Math.floor(p.y/40),key=i+','+j;if(key===frontierKey)return;frontierKey=key;for(const r of resources.filter(r=>r.frontier))disposeMesh(r.mesh);resources=resources.filter(r=>!r.frontier);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const x=a*40+20,y=b*40+20;if(x>=0&&x<=width&&y>=0&&y<=height)continue;for(const [kind,dx,dy] of [['water',-7,0],['food',7,5],['fossil',0,-9]]){makeResource(kind,x+dx,y+dy);resources[resources.length-1].frontier=true}}}
  function collect(p,dt,grant){
    for(const r of resources){
      if(r.cooldown>0){r.cooldown=Math.max(0,r.cooldown-dt);r.mesh.visible=r.cooldown===0;continue}
      if(distance(p,r)>r.radius+0.8)continue;
      if(r.kind==='water'){
        if(state.thirst<95){state.thirst=100;state.drinks++;collectItem(state.progress,'water');notify('Agua encontrada');r.cooldown=3}
      }else if(r.kind==='food'){
        if(HERBIVORES.includes(state.species)||state.hunger<45){state.hunger=clamp(state.hunger+(HERBIVORES.includes(state.species)?40:13),0,100);state.food++;collectItem(state.progress,'food');grant(8,5);r.cooldown=18;notify(HERBIVORES.includes(state.species)?'Vegetación consumida':'Alimento de emergencia')}
      }else{grant(20,20);state.fossils++;collectItem(state.progress,'fossil');r.cooldown=60;notify('Fósil descubierto: +20 XP');if(state.fossils>=3)unlock('fossil')}
      r.mesh.visible=r.cooldown===0;
    }
  }
  function tick(dt,p,grant,damage){
    if(!state)return;
    state.age+=dt;
    const next=regionAt(p.x,p.y,width,height);
    if(next!==region){region=next;if(biomes[next.key])applyBiome(next.key);if(!state.visited.includes(next.key)){state.visited.push(next.key);if(!['arena','spectator'].includes(state.mode))grant(15,10);notify('Nueva región: '+next.name)}}
    const moving=Math.hypot(p.vx,p.vy)>1;
    tickNeeds(state,dt,region,moving);
    if(state.mutation==='Metabolismo'&&state.mode!=='sandbox'){state.hunger=clamp(state.hunger+dt*.15,0,100);state.thirst=clamp(state.thirst+dt*.15,0,100)}
    if(state.mutation==='Resistencia')state.stamina=clamp(state.stamina+dt*.7,0,100);
    state.weatherLeft-=dt;
    if(state.weatherLeft<=0){
      const choices=['Despejado','Niebla','Sequía','Tormenta'];
      state.weather=choices[(choices.indexOf(state.weather)+1+Math.floor(Math.random()*3))%4];state.weatherLeft=state.mode==='extinction'?20:42;
      if(state.weather!=='Despejado')state.events++;notify('Clima: '+state.weather);
    }
    const daylight=.55+.45*Math.sin(state.age*Math.PI/90+Math.PI/2);
    hemiLight.intensity=.35+.6*daylight;sunLight.intensity=.2+.95*daylight;
    scene.fog.near=state.weather==='Niebla'?12:state.weather==='Tormenta'?24:40;
    scene.fog.far=state.weather==='Niebla'?40:state.weather==='Tormenta'?60:95;
    if(state.mode==='spectator'){hudClock+=dt;if(hudClock>=.25){hudClock=0;render(p)}return}
    if(state.mode!=='arena'){frontierResources(p);collect(p,dt,grant);}
    if(!moving&&state.hunger>45&&state.thirst>45&&p.hp>0&&p.hp<100)p.hp=Math.min(100,p.hp+dt*(1.1+state.progress.skills.recovery*.8));
    if(state.visited.length===REGIONS.length)unlock('explorer');if(p.level===4)unlock('apex');if(state.age>=120)unlock('survivor');
    if(state.nest&&distance(p,state.nest)<6){state.nest.progress+=dt;if(state.nest.progress>=30){state.nest=null;state.offspring++;showNest();grant(100,60);notify('¡Ha nacido una cría!');unlock('parent')}}
    if(state.mode==='extinction'&&state.weatherLeft<5&&!hazard&&state.events>0&&state.lastHazard!==state.events){state.lastHazard=state.events;eventHazard(p)}
    if(hazard){hazard.left-=dt;if(hazard.left<=0){const hit=distance(p,hazard)<6;disposeMesh(hazard.mesh);hazard=null;if(hit){notify('Impacto cercano');damage()}}}
    scentLeft=Math.max(0,scentLeft-dt);for(const r of resources)r.mesh.scale.setScalar(scentLeft>0&&r.kind!=='water'?1.35:1);
    if(state.mode==='story'&&advanceCampaign(state,p,grant)){state.storyDone=state.progress.chapter===CHAPTERS.length;notify(state.storyDone?'¡Campaña completada!':'Capítulo completado · abre el diario')}
    if(!['sandbox','arena','spectator'].includes(state.mode)&&(state.hunger<=0||state.thirst<=0)){state.damageClock+=dt;if(state.damageClock>=12){state.damageClock=0;notify('Peligro: hambre o deshidratación');damage()}}else state.damageClock=0;
    messageLeft=Math.max(0,messageLeft-dt);hudClock+=dt;saveClock+=dt;
    if(hudClock>=.25){hudClock=0;render(p)}
  }
  function render(p){
    if(!state)return;
    const marker=hud.querySelector('.world-map i');marker.style.left=clamp(p.x/width*100,2,98)+'%';marker.style.top=clamp(p.y/height*100,2,98)+'%';const nav=hud.querySelector('.frontier-nav');const dx=p.x-width/2,dy=p.y-height/2;const dirs=['E','SE','S','SO','O','NO','N','NE'];const bearing=dirs[(Math.round(Math.atan2(-dy,-dx)/(Math.PI/4))+8)%8];nav.textContent='Origen: '+Math.round(Math.hypot(dx,dy))+' m · '+bearing+' | '+Math.round(dx)+', '+Math.round(dy);
    hud.querySelector('.world-location').textContent=(region?.name||'Explorando')+' · '+(Math.sin(state.age*Math.PI/90+Math.PI/2)>0?'Día':'Noche')+' · '+state.weather;
    for(const k of ['hunger','thirst','stamina'])hud.querySelector('[data-meter="'+k+'"]').textContent=Math.round(state[k])+'%';
    const targets=state.mode==='spectator'?'Observando el ecosistema':state.mode==='arena'?'Derrota rivales y supera tu récord':state.visited.length<REGIONS.length?'Explora las '+REGIONS.length+' regiones ('+state.visited.length+'/'+REGIONS.length+')':state.drinks<3?'Bebe agua 3 veces ('+state.drinks+'/3)':state.food<8?'Encuentra 8 alimentos ('+state.food+'/8)':'Objetivos de exploración completados';
    hud.querySelector('.world-mission').textContent=(state.mode==='story'?(CHAPTERS[state.progress.chapter]?CHAPTERS[state.progress.chapter].title+' · '+CHAPTERS[state.progress.chapter].text:'Campaña completada'):targets)+(state.mutation?' · '+state.mutation:'')+' · Territorios '+state.territories.length+' · Manada '+allyCount+' · Gen. '+state.generation+(state.nest?' · Nido '+Math.floor(state.nest.progress)+'/30 s':state.offspring?' · Cría disponible':'');
    hud.querySelector('[data-action=nest]').hidden=['arena','spectator'].includes(state.mode)||p.level<3||!!state.nest||state.offspring>0;
    for(const k of ['scent','pack','territory'])hud.querySelector('[data-action='+k+']').hidden=['arena','spectator'].includes(state.mode);
    hud.querySelector('.world-message').textContent=messageLeft>0?lastMessage:'';
    hud.querySelector('[data-action=mutation]').hidden=state.mode==='spectator'||p.level<2||!!state.mutation;
  }
  function mutate(p){
    if(!state||p.level<2||state.mutation)return;
    const choices=['Resistencia','Agilidad','Metabolismo'];
    const input=window.prompt('Elige una mutación: 1 Resistencia (energía), 2 Agilidad (velocidad), 3 Metabolismo (necesidades)','1');
    if(!['1','2','3'].includes(input))return;
    state.mutation=choices[Number(input)-1];notify('Mutación: '+state.mutation);render(p)
  }
  function eaten(){if(!state||HERBIVORES.includes(state.species))return;state.food++;collectItem(state.progress,'food');state.hunger=clamp(state.hunger+28,0,100)}
  function speedFactor(){if(!state)return 1;return (state.stamina<15?.65:1)*(state.mutation==='Agilidad'?1.15:1)*(AQUATIC.includes(state.species)?(region?.key==='oceano'?1.25:.35):region?.key==='oceano'&&!FLYING.includes(state.species)&&state.species!=='spino'?.55:state.species==='spino'&&['pantano','oceano'].includes(region?.key)?1.3:1)}
  function recruit(p,enemies,defs){if(!state||p.level<2){notify('Manada disponible desde nivel 2');return}const allies=enemies.filter(e=>e.ally);if(allies.length>=3){notify('Manada completa');return}const candidate=enemies.filter(e=>!e.ally&&!defs[e.type].isRival&&defs[e.type].level<=p.level&&distance(e,p)<12).sort((a,b)=>distance(a,p)-distance(b,p))[0];if(!candidate){notify('Acércate a una criatura de tu nivel o menor');return}candidate.ally=true;allyCount++;notify('Nuevo compañero de manada')}
  function claim(p,grant){if(!state||p.level<3){notify('Territorio disponible desde nivel 3');return}const r=regionAt(p.x,p.y,width,height);if(state.territories.includes(r.key)){notify('Este territorio ya te pertenece');return}state.territories.push(r.key);grant(75,30);notify('Territorio conquistado: '+r.name)}
  function inWater(p){return waterAt?waterAt(p.x,p.y):p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height&&regionAt(p.x,p.y,width,height).key==='oceano'}
  function steer(e,enemies,p,def,defs,dt){
    if(!state||def.isRival)return;
    if(e.ally){const d=distance(e,p),a=Math.atan2(p.y-e.y,p.x-e.x);e.vx=d>4?Math.cos(a)*Math.min(12,d):0;e.vy=d>4?Math.sin(a)*Math.min(12,d):0;return;}
    if(state.mode!=='arena'){ecology(e,enemies,p,def,dt,resources,state.species);return;}
    let target=null,flee=false;
    if(def.level<p.level&&!HERBIVORES.includes(state.species)&&distance(e,p)<13){target=p;flee=true}
    else if(def.level>p.level&&distance(e,p)<14){target=p}
    else if(def.level>=2){let nearest=14;for(const other of enemies){if(other===e||defs[other.type].isRival||defs[other.type].level>=def.level)continue;const d=distance(e,other);if(d<nearest){nearest=d;target=other}}}
    else{let nearest=7;for(const other of enemies){if(other===e||defs[other.type].level<=def.level)continue;const d=distance(e,other);if(d<nearest){nearest=d;target=other;flee=true}}}
    if(target){const angle=Math.atan2(target.y-e.y,target.x-e.x)+(flee?Math.PI:0);const k=Math.min(1,dt*3);e.vx+=(Math.cos(angle)*def.speed-e.vx)*k;e.vy+=(Math.sin(angle)*def.speed-e.vy)*k}
  }
  function hunt(enemies,defs,dt,removeEnemy){
    if(!state)return;
    for(const predator of [...enemies]){
      const def=defs[predator.type];if(predator.ally||def.level<2||def.isRival||!enemies.includes(predator)||(state.mode!=='arena'&&(HERBIVORES.includes(predator.species)||FLYING.includes(predator.species)||predator.behavior!=='Cazando')))continue;
      predator.huntCooldown=Math.max(0,(predator.huntCooldown||0)-dt);
      if(predator.huntCooldown>0)continue;
      const prey=enemies.find(e=>e!==predator&&!e.ally&&!defs[e.type].isRival&&defs[e.type].level<def.level&&distance(e,predator)<e.radius+predator.radius);
      if(prey&&(state.mode==='arena'||HERBIVORES.includes(prey.species))){removeEnemy(prey);predator.huntCooldown=8;predator.hunger=100}
    }
  }
  function save(p,score){
    if(!state||p.lives<=0)return false;
    const c={version:1,mode:state.mode,species:state.species,x:p.x,y:p.y,level:p.level,xp:p.xp,lives:p.lives,hp:p.hp??100,score};
    for(const key of ['hunger','thirst','stamina','age','food','drinks','events','visited','mutation','generation','eggs','offspring','fossils','bosses','nest','storyDone','territories','seed','progress'])c[key]=state[key];
    saveClock=0;return write(SAVE,c)
  }
  function finish(score){
    if(!state)return;
    if(!['sandbox','spectator'].includes(state.mode)){
      const records=read(RECORD,{});const old=records[state.mode]||{};
      records[state.mode]={seconds:Math.max(old.seconds||0,state.age),score:Math.max(old.score||0,score)};
      write(RECORD,records);
    }
    journal.hidden=true;remove(SAVE);disposeResources();resetLighting();hud.hidden=true;refreshMenu()
  }
  function bind({onResume,onSave,onMenu,onMutation,onNest,onScent,onPack,onTerritory}){
    resume.addEventListener('click',()=>{const c=read(SAVE,null);if(checkpointValid(c,width,height)){modeSelect.value=c.mode;refreshMenu();onResume(c)}});
    hud.querySelector('[data-action=save]').addEventListener('click',onSave);
    hud.querySelector('[data-action=menu]').addEventListener('click',onMenu);
    hud.querySelector('[data-action=mutation]').addEventListener('click',onMutation);
    hud.querySelector('[data-action=nest]').addEventListener('click',onNest);
    hud.querySelector('[data-action=scent]').addEventListener('click',onScent);
    hud.querySelector('[data-action=pack]').addEventListener('click',onPack);hud.querySelector('[data-action=territory]').addEventListener('click',onTerritory);hud.querySelector('[data-action=journal]').addEventListener('click',showJournal);
  }
  return {start,tick,eaten,speedFactor,steer,hunt,save,finish,bind,mutate,notify,refreshMenu,buildNest,inherit,scent,recruit,claim,inWater,
    journalOpen:()=>!journal.hidden,closeJournal:()=>{journal.hidden=true},skill:k=>state?.progress.skills[k]||0,levelUp:()=>{if(state)state.progress.points=Math.min(100,state.progress.points+1)},victory:boss=>{if(state){state.progress.kills++;if(boss)state.bosses++}},weather:()=>state?.weather||'Despejado',mode:()=>modeSelect.value,active:()=>!!state,sandbox:()=>['sandbox','spectator'].includes(state?.mode),spectator:()=>state?.mode==='spectator',arena:()=>state?.mode==='arena',herbivore:()=>HERBIVORES.includes(state?.species),
    shouldSave:()=>!!state&&saveClock>=15,elapsed:()=>state?.age||0,
    leave:()=>{journal.hidden=true;disposeResources();resetLighting();hud.hidden=true;refreshMenu();state=null}};
}
