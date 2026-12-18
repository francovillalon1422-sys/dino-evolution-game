// Original procedural art. No downloaded textures or extra network dependencies.
export function createVisuals(T,{scene,renderer,ground,sun,hemi,width,height,terrain}){
  const rng=(()=>{let s=98127;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}})();
  const mix=(a,b,t)=>a+(b-a)*t;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const low=()=>document.getElementById('graphics-quality')?.value==='low'||(document.getElementById('graphics-quality')?.value!=='high'&&matchMedia('(pointer: coarse)').matches);
  function texture(kind){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');const im=ctx.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=(y*256+x)*4;let v;
      if(kind==='skin'){const xx=(x+(Math.floor(y/12)%2)*6)%12-6,yy=y%12-6;v=155+65*Math.max(0,1-Math.hypot(xx,yy)/7)+rng()*25}
      else{const grain=rng();v=145+28*Math.sin(x*.07+Math.sin(y*.09)*2)+20*Math.sin(y*.13+x*.04)+18*Math.sin(x*.39)*Math.cos(y*.43)+grain*35}
      im.data[i]=im.data[i+1]=im.data[i+2]=clamp(v,0,255);im.data[i+3]=255;
    }
    ctx.putImageData(im,0,0);const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;
  }
  const groundTexture=texture('ground');groundTexture.repeat.set(34,26);
  const skin=texture('skin');skin.repeat.set(4,3);
  ground.geometry.dispose();ground.geometry=new T.PlaneGeometry(terrain.gw,terrain.gh,terrain.nx,terrain.nz);
  const pos=ground.geometry.attributes.position, colors=new Float32Array(pos.count*3);
  const palette=[0x55723a,0xbc9a60,0x79817a,0xc6d6d5,0x46664a,0x48747c].map(c=>new T.Color(c));
  const col=new T.Color(),temp=new T.Color();
  for(let i=0;i<pos.count;i++){
    pos.setZ(i,terrain.grid[i]);
    const x=clamp((pos.getX(i)+width/2)/width*3-.5,0,2),y=clamp((-pos.getY(i)+height/2)/height*2-.5,0,1);
    const x0=Math.floor(x),x1=Math.min(2,x0+1);col.copy(palette[x0]).lerp(palette[x1],x-x0);temp.copy(palette[3+x0]).lerp(palette[3+x1],x-x0);col.lerp(temp,y);
    col.multiplyScalar(.86+.22*(.5+.5*Math.sin(pos.getX(i)*.31+Math.cos(pos.getY(i)*.24))));colors.set([col.r,col.g,col.b],i*3);
  }
  pos.needsUpdate=true;ground.geometry.computeVertexNormals();ground.geometry.computeBoundingSphere();
  ground.geometry.setAttribute('color',new T.BufferAttribute(colors,3));ground.material.color.set(0xffffff);ground.material.vertexColors=true;ground.material.map=groundTexture;ground.material.bumpMap=groundTexture;ground.material.bumpScale=.32;ground.material.roughness=.94;ground.material.needsUpdate=true;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  sun.shadow.bias=-.00025;sun.shadow.normalBias=.035;sun.shadow.radius=4;sun.shadow.camera.left=-31;sun.shadow.camera.right=31;sun.shadow.camera.top=31;sun.shadow.camera.bottom=-31;sun.shadow.camera.far=115;sun.shadow.camera.updateProjectionMatrix();scene.add(sun.target);
  const sky=new T.Mesh(new T.SphereGeometry(185,24,14),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{horizon:{value:new T.Color(0x9cbaa4)},zenith:{value:new T.Color(0x427baf)},sunColor:{value:new T.Color(0xffd6a2)},sunDir:{value:new T.Vector3(.45,.75,.35).normalize()},clock:{value:0}},
    vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'varying vec3 vDir;uniform vec3 horizon,zenith,sunColor,sunDir;uniform float clock;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}void main(){vec3 d=normalize(vDir);float h=smoothstep(-.12,.75,d.y);vec3 c=mix(horizon,zenith,h);vec2 uv=d.xz/max(.12,d.y+.16)*2.5+vec2(clock*.008,0.);float n=noise(uv)*.55+noise(uv*2.1)*.28+noise(uv*4.3)*.12+noise(uv*8.1)*.05;float cloud=smoothstep(.48,.72,n)*smoothstep(.02,.22,d.y);c=mix(c,mix(horizon,vec3(.82,.86,.88),.55),cloud*.72);float s=max(0.,dot(d,sunDir));c+=sunColor*(pow(s,95.)*.35+smoothstep(.998,.9994,s)*.9);gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
  }));sky.material.fragmentShader=sky.material.fragmentShader.replace('; #include',';\n#include');sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
  const horizon=new T.Color(),zenith=new T.Color(),sunTint=new T.Color();const dayHorizon=new T.Color(0xb5cdb6),warmHorizon=new T.Color(0xe7b181),dayZenith=new T.Color(0x477ca6),daySun=new T.Color(0xffe2b1);
  const nature=new T.Group();scene.add(nature);
  const dummy=new T.Object3D();
  function batch(geometry,material,items){
    const m=new T.InstancedMesh(geometry,material,items.length);m.castShadow=true;m.receiveShadow=true;
    items.forEach((o,i)=>{dummy.position.set(o.x,o.y+terrain.heightAt(o.x,o.z),o.z);dummy.rotation.set(o.rx||0,o.r||0,o.rz||0);dummy.scale.set(o.sx||1,o.sy||1,o.sz||1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(o.color)m.setColorAt(i,new T.Color(o.color))});
    m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere();nature.add(m);return m;
  }
  const bark=[],canopy=[],fern=[],rocks=[],grass=[],peaks=[],conifers=[];
  const ocean=(x,z)=>x>width/6&&z>0;
  for(let i=0;i<165;i++){
    const x=(rng()-.5)*width,z=(rng()-.5)*height;
    if(ocean(x,z)||Math.hypot(x,z)<8)continue;
    const dry=x>-width/6&&x<width/6&&z<0, snow=x< -width/6&&z>0;
    if(dry&&rng()>.24)continue;
    const h=2.7+rng()*4,r=.26+rng()*.25;
    bark.push({x,y:h*.5,z,sx:r,sy:h,sz:r,r:rng()*6});
    if(!dry&&rng()<.45){for(let k=0;k<4;k++)conifers.push({x,y:h*.48+k*h*.19,z,sx:1.65-k*.29,sy:h*.43,sz:1.65-k*.29,color:snow?0x8dada1:0x355b3b});continue;}for(let k=0;k<3;k++){const s=1.3+rng()*.8;canopy.push({x:x+(rng()-.5)*1.5,y:h*.68+k*h*.14,z:z+(rng()-.5)*1.5,sx:s*(1-k*.13),sy:s*.72,sz:s,r:rng()*6,color:snow?0xa7bab1:dry?0x8c8950:[0x2f6538,0x51743c,0x3a7951][k]})}
  }
  for(let i=0;i<420;i++){
    const x=(rng()-.5)*width,z=(rng()-.5)*height;if(ocean(x,z))continue;
    const dry=x>-width/6&&x<width/6&&z<0;if(dry&&rng()>.18)continue;
    const s=.25+rng()*.55;
    for(let k=0;k<3;k++)fern.push({x,y:s*.45,z,sx:s*.18,sy:s*1.5,sz:s*.8,r:k*Math.PI/3+rng()*.2,rx:.45,color:dry?0xaa9e58:0x527c3b});
  }
  for(let i=0;i<90;i++){const x=(rng()-.5)*width,z=(rng()-.5)*height;if(ocean(x,z))continue;const s=.2+rng()*.65;rocks.push({x,y:s*.35,z,sx:s*1.6,sy:s*.7,sz:s,r:rng()*6,color:0x838779})}
  for(let i=0;i<32;i++){const a=i/32*Math.PI*2,h=7+rng()*15;peaks.push({x:Math.cos(a)*(width*.72+12),y:h*.35,z:Math.sin(a)*(height*.72+12),sx:8+rng()*10,sy:h,sz:8+rng()*10,r:rng()*6,color:0x64786b})}
  const mat=(color,roughness=1)=>new T.MeshStandardMaterial({color,roughness,flatShading:false});
  batch(new T.CylinderGeometry(.48,1,1,10),mat(0x68503b),bark);
  batch(new T.IcosahedronGeometry(1,2),mat(0xffffff),canopy);batch(new T.ConeGeometry(1,1,10),mat(0xffffff),conifers);
  const leaf=new T.BufferGeometry(),lp=[],li=[];for(let j=0;j<=10;j++){const t=j/10,w=Math.sin(Math.PI*t)*.65;lp.push(-w,t*1.5,Math.sin(t*Math.PI)*.32,0,t*1.5,Math.sin(t*Math.PI)*.32+.09,w,t*1.5,Math.sin(t*Math.PI)*.32);if(j<10){const b=j*3;li.push(b,b+3,b+1,b+1,b+3,b+4,b+1,b+4,b+2,b+2,b+4,b+5)}}leaf.setAttribute('position',new T.Float32BufferAttribute(lp,3));leaf.setIndex(li);leaf.computeVertexNormals();const lm=mat(0xffffff);lm.side=T.DoubleSide;const plants=batch(leaf,lm,fern.map(o=>({...o,sx:o.sz,sy:o.sy*.7,sz:o.sz,rx:.8})));
  batch(new T.DodecahedronGeometry(1,0),mat(0xffffff),rocks);
  batch(new T.ConeGeometry(1,1,9),mat(0xffffff),peaks);
  const waterMat=new T.MeshPhysicalMaterial({color:0x367b86,roughness:.19,metalness:.12,clearcoat:.85,clearcoatRoughness:.16,transparent:true,opacity:.82,bumpMap:groundTexture,bumpScale:.16});
  const water=new T.Mesh(new T.PlaneGeometry(width/3,height/2,30,24),waterMat);water.rotation.x=-Math.PI/2;water.position.set(width/3,.05,height/4);scene.add(water);
  const waterPos=water.geometry.attributes.position;let perfTime=0,perfFrames=0,adaptive=1;const baseDpr=Math.min(devicePixelRatio||1,2);
  const rainGeo=new T.BufferGeometry(),rainArr=new Float32Array(120*6);rainGeo.setAttribute('position',new T.BufferAttribute(rainArr,3));
  const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xc0dce8,transparent:true,opacity:.43,depthWrite:false}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
  const dustGeo=new T.BufferGeometry(),dustArr=new Float32Array(64*3);dustGeo.setAttribute('position',new T.BufferAttribute(dustArr,3));
  const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xcbb994,size:.27,transparent:true,opacity:.54,depthWrite:false}));dust.frustumCulled=false;dust.visible=false;scene.add(dust);const dustState=Array.from({length:64},()=>({life:0,x:0,y:0,z:0,vx:0,vz:0}));let slot=0,dustClock=0;
  const ringGeo=new T.RingGeometry(.7,1,24);const rings=Array.from({length:8},()=>{const m=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xd4f4ff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;scene.add(m);m.visible=false;return {m,life:0}});let ringSlot=0;
  const footCanvas=document.createElement('canvas');footCanvas.width=footCanvas.height=64;const footCtx=footCanvas.getContext('2d');footCtx.fillStyle='#ffffff';footCtx.beginPath();footCtx.ellipse(32,39,11,13,0,0,Math.PI*2);footCtx.fill();for(const [x,y,r] of [[14,20,-.55],[32,13,0],[50,20,.55]]){footCtx.beginPath();footCtx.ellipse(x,y,6,15,r,0,Math.PI*2);footCtx.fill()}const footTexture=new T.CanvasTexture(footCanvas);
  const printGeo=new T.PlaneGeometry(.55,.75);const prints=Array.from({length:24},()=>{const m=new T.Mesh(printGeo,new T.MeshBasicMaterial({color:0x201d15,map:footTexture,transparent:true,opacity:.18,depthWrite:false}));m.rotation.x=-Math.PI/2;m.visible=false;scene.add(m);return {m,life:0}});let printSlot=0,footClock=0;
  function reset(){for(const d of dustState)d.life=0;for(const r of [...rings,...prints]){r.life=0;r.m.visible=false}dust.visible=false;rain.visible=false;footClock=0;dustClock=0}
  function tick(dt,{camera,player,speed=0,age=0,weather='',running=false,aquatic=false,arcade=false,spectator=false,underwater=false}){
    if(running){perfTime+=dt;perfFrames++;if(perfTime>3){const fps=perfFrames/perfTime;const next=clamp(adaptive+(fps<27?-.15:fps>53?.08:0),.55,1);if(Math.abs(next-adaptive)>.01){adaptive=next;renderer.setPixelRatio(Math.max(.65,baseDpr*adaptive))}perfTime=0;perfFrames=0}}const t=age;const day=arcade||!running?1:.5+.5*Math.cos(t*Math.PI/90);
    const warm=Math.pow(1-Math.abs(day-.55)*1.8,3);
    horizon.set(0x344754).lerp(dayHorizon,day).lerp(warmHorizon,clamp(warm*.35,0,.35));
    zenith.set(0x0a1730).lerp(dayZenith,day);sunTint.set(0xa4c4ff).lerp(daySun,day);
    sky.position.copy(camera.position);sky.material.uniforms.clock.value=t;sky.material.uniforms.horizon.value.copy(horizon);sky.material.uniforms.zenith.value.copy(zenith);sky.material.uniforms.sunColor.value.copy(sunTint);
    sun.color.copy(sunTint);sun.intensity=mix(.12,2.65,day);hemi.intensity=mix(.32,1.05,day);scene.fog.color.copy(horizon);scene.fog.near=weather==='Niebla'?15:weather==='Tormenta'?20:34;scene.fog.far=weather==='Niebla'?45:weather==='Tormenta'?65:155;
    if(underwater){scene.fog.color.set(0x1d6674);scene.fog.near=2;scene.fog.far=24;sky.material.uniforms.horizon.value.set(0x236779);sky.material.uniforms.zenith.value.set(0x154453);}
    const px=player.position.x,pz=player.position.z;sun.target.position.set(px,terrain.surface(px,pz),pz);sun.position.set(px+24,45,pz+15);sun.target.updateMatrixWorld();
    plants.rotation.y=Math.sin(t*.7)*.002;
    water.visible=true;
    if(!low()&&water.visible){for(let i=0;i<waterPos.count;i++)waterPos.setZ(i,Math.sin(waterPos.getX(i)*.65+t*1.6)*.045+Math.sin(waterPos.getY(i)*.8-t)*.035);waterPos.needsUpdate=true;water.geometry.computeVertexNormals()}
    const wet=water.visible&&ocean(px,pz);
    rain.visible=running&&weather==='Tormenta'&&!low();
    if(rain.visible){for(let i=0;i<120;i++){const x=px+(rng()-.5)*34,z=pz+(rng()-.5)*34,y=3+rng()*19;rainArr.set([x,y,z,x+.22,y-1.25,z+.09],i*6)}rainGeo.attributes.position.needsUpdate=true}
    if(running&&!spectator&&speed>2){footClock+=dt;dustClock+=dt;if(footClock>.24){footClock=0;if(wet){const r=rings[ringSlot++%rings.length];r.life=1;r.m.position.set(px,.24,pz);r.m.visible=true}else if(!aquatic){const r=prints[printSlot++%prints.length];r.life=4;r.m.position.set(px,terrain.surface(px,pz)+.06,pz);r.m.rotation.z=player.rotation.y;r.m.visible=true}}
      if(!wet&&!aquatic&&!low()&&dustClock>.07){dustClock=0;for(let i=0;i<3;i++){const d=dustState[slot++%64];Object.assign(d,{life:.6+rng()*.5,x:px+(rng()-.5),y:terrain.surface(px,pz)+.2,z:pz+(rng()-.5),vx:(rng()-.5)*1.5,vz:(rng()-.5)*1.5})}}}
    for(const r of rings){r.life=Math.max(0,r.life-dt);r.m.visible=r.life>0;r.m.scale.setScalar(1+(1-r.life)*2);r.m.material.opacity=r.life*.45}
    for(const r of prints){r.life=Math.max(0,r.life-dt);r.m.visible=r.life>0;r.m.material.opacity=Math.min(.18,r.life*.07)}
    let active=false;dustState.forEach((d,i)=>{d.life=Math.max(0,d.life-dt);if(d.life){active=true;d.x+=d.vx*dt;d.z+=d.vz*dt;d.y+=dt*.8;dustArr.set([d.x,d.y,d.z],i*3)}else dustArr.set([0,-100,0],i*3)});dust.visible=active;dustGeo.attributes.position.needsUpdate=true;
  }
  function enhance(mat){if(mat?.isMeshStandardMaterial){mat.bumpMap=skin;mat.bumpScale=.075;mat.roughness=.82;mat.needsUpdate=true}return mat}
  return {tick,reset,enhance};
}
