import * as T from 'three';
const mat=(color,more={})=>new T.MeshStandardMaterial({color,roughness:.86,...more});
const palette={
  floor: ['#514c53','#5c5559','#5a5357','#4d484e','#62575b','#554d52'].map(c=>mat(c,{roughness:.48})),
  stone:mat('#d0b49b'), trim:mat('#ead0ae'), dark:mat('#3b302e'), wood:mat('#805039'), plank:mat('#ab724b'),
  plaster:mat('#b6a096'), rug:mat('#603e51'), edge:mat('#d9a45d'), metal:mat('#332f30',{metalness:.55,roughness:.5}),
  glass:mat('#47405d',{roughness:.55}), light:new T.MeshStandardMaterial({color:'#ffda8b',emissive:'#ffb35e',emissiveIntensity:2.5}),
  plinth:mat('#57474a'), ivory:mat('#efd6b5'), gold:mat('#dcb36d',{metalness:.35}), leaf:[mat('#5a7141'),mat('#7d8f49'),mat('#3f5839')]
};
const cube=new T.BoxGeometry(1,1,1);
function box(parent,x,y,z,w,h,d,material,shadow=true){
  const m=new T.Mesh(cube,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
function mesh(parent,geometry,material,x=0,y=0,z=0,shadow=true){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
function rng(i){return ((Math.sin(i*12.9898+78.233)*43758.5453)%1+1)%1;}
function archShape(w,h){
  const r=w/2,s=new T.Shape();
  s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,h-r);s.absarc(0,h-r,r,0,Math.PI,false);s.lineTo(-r,0);return s;
}
function archWindow(parent,x,y,z,w,h){
  const win=group(parent,x,y,z);
  const backdrop=mesh(win,new T.ShapeGeometry(archShape(w,h)),palette.glass,0,0,0,false);
  const material=backdrop.material.clone();material.color.set('#515779');backdrop.material=material;
  // Layered warm sunset panes and a dark mullion grid.
  const paneCols=['#b47b67','#97647a','#74739a','#646888'];
  const r=w/2,top=h-r;
  for(let row=0;row<5;row++){
    const yy=.13+row*(top-.05)/5,hh=(top-.05)/5-.07;
    for(let col=0;col<3;col++){
      const pw=(w-.15)/3,xx=-w/2+.075+pw*(col+.5);
      box(win,xx,yy+hh/2,.015,pw-.05,hh,.021,mat(paneCols[Math.min(row,3)],{emissive:paneCols[Math.min(row,3)],emissiveIntensity:.13}),false);
    }
  }
  const shape=archShape(w+.26,h+.14);
  const hole=new T.Path();hole.moveTo(-r,.05);hole.lineTo(-r,top);hole.absarc(0,top,r,Math.PI,0,true);hole.lineTo(r,.05);hole.lineTo(-r,.05);shape.holes.push(hole);
  mesh(win,new T.ExtrudeGeometry(shape,{depth:.10,bevelEnabled:false,curveSegments:20}),palette.trim,0,-.04,.04);
  const border=archShape(w+.08,h+.05);
  const inner=new T.Path();inner.moveTo(-r+.06,.1);inner.lineTo(-r+.06,top);inner.absarc(0,top,r-.06,Math.PI,0,true);inner.lineTo(r-.06,.1);inner.lineTo(-r+.06,.1);border.holes.push(inner);
  mesh(win,new T.ExtrudeGeometry(border,{depth:.055,bevelEnabled:false,curveSegments:20}),palette.metal,0,0,.15);
  [-w/6,w/6].forEach(xx=>box(win,xx,h/2-.04,.20,.065,h-.19,.065,palette.metal));
  box(win,0,top,.20,w,.075,.07,palette.metal);
  box(win,0,.02,.2,w+.38,.15,.32,palette.trim);
}
function lantern(parent,x,y,z){
  const g=group(parent,x,y,z);
  box(g,0,0,0,.29,.74,.16,palette.metal);
  box(g,0,0,.12,.22,.55,.20,palette.light);
  box(g,0,.32,.12,.32,.09,.28,palette.gold);
  box(g,0,-.32,.12,.32,.09,.28,palette.gold);
  const l=new T.PointLight('#ffba72',4,4,2);l.position.set(0,0,.42);g.add(l);
}
function plant(parent,x,z,s=1){
  const g=group(parent,x,0,z);g.scale.setScalar(s);
  box(g,0,.28,0,.68,.56,.68,palette.stone);
  box(g,0,.57,0,.75,.13,.75,palette.trim);
  box(g,0,.64,0,.58,.05,.58,palette.dark);
  for(let i=0;i<7;i++){
    const angle=i*Math.PI*2/7;
    const branch=group(g,0,.65,0);branch.rotation.y=angle;branch.rotation.z=-.4-.32*rng(i);
    box(branch,0,.31,0,.045,.65,.045,palette.leaf[2]);
    const leaf=mesh(branch,new T.IcosahedronGeometry(.35,0),palette.leaf[i%3],0,.70,0);
    leaf.scale.set(.64,1.8,.41);leaf.rotation.z=.18;
  }
  return g;
}
function bench(parent,x,z,angle=0){
  const g=group(parent,x,0,z);g.rotation.y=angle;
  for(const dx of [-.83,.83])for(const dz of [-.25,.25])box(g,dx,.22,dz,.13,.44,.13,palette.dark);
  for(let i=0;i<4;i++)box(g,0,.47,(i-1.5)*.17,2.03,.14,.155,palette.plank);
  return g;
}
function wall(parent,segment){
  const length=segment.hi-segment.lo,mid=(segment.lo+segment.hi)/2;
  const [x,z]=segment.axis==='x'?[mid,segment.line]:[segment.line,mid];
  const angle={north:0,south:Math.PI,west:Math.PI/2,east:-Math.PI/2}[segment.side];
  const w=group(parent,x,0,z);w.rotation.y=angle;
  if(segment.style==='cutaway'){
    box(w,0,.10,0,length,.20,.32,palette.trim);
    return;
  }
  box(w,0,2.45,0,length,4.9,.32,palette.plaster);
  box(w,0,.15,.21,length,.30,.18,palette.trim);
  box(w,0,4.75,.15,length,.3,.28,palette.trim);
  box(w,0,4.95,.06,length,.1,.36,palette.dark);
  if(segment.style==='windowed'&&length>=3.3){
    const bays=Math.max(1,Math.floor(length/4.1)),bay=length/bays;
    for(let i=0;i<bays;i++){
      const px=-length/2+bay*(i+.5);
      archWindow(w,px,.72,.19,Math.min(2.6,bay-.9),3.45);
    }
    for(let i=0;i<=bays;i++){
      const px=-length/2+bay*i;
      box(w,px,2.35,.28,.31,4.65,.39,palette.stone);
      box(w,px,.28,.28,.52,.51,.5,palette.trim);
      box(w,px,4.64,.28,.51,.32,.48,palette.trim);
      if(i>0&&i<bays)lantern(w,px,2.55,.53);
      if(length>8&&i===bays-1){
        for(let j=0;j<7;j++){
          const leaf=mesh(w,new T.IcosahedronGeometry(.14,0),palette.leaf[j%3],px+.22+Math.sin(j*1.22)*.10,4.81-j*.24,.44);
          leaf.scale.set(1.1,1.5,.55);leaf.rotation.z=(j%2?1:-1)*.55;
        }
      }
    }
  }else if(length>2.5){
    const n=Math.max(1,Math.floor(length/4));
    for(let i=0;i<n;i++)lantern(w,-length/2+length/n*(i+.5),2.55,.26);
  }
  if(segment.style==='windowed'&&length>17){
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#854b3d';ctx.fillRect(0,0,256,512);
    ctx.strokeStyle='#e4b777';ctx.lineWidth=6;ctx.strokeRect(15,15,226,482);
    ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(128,76);ctx.lineTo(186,108);ctx.lineTo(186,174);ctx.lineTo(128,208);ctx.lineTo(70,174);ctx.lineTo(70,108);ctx.closePath();ctx.moveTo(70,108);ctx.lineTo(128,141);ctx.lineTo(186,108);ctx.moveTo(128,141);ctx.lineTo(128,208);ctx.stroke();
    ctx.fillStyle='#f4d1a2';ctx.textAlign='center';ctx.font='bold 34px sans-serif';ctx.fillText('3D SPACE',128,280);
    ctx.font='20px sans-serif';ctx.fillText('PRINT DESIGN',128,325);ctx.fillText('GALLERY',128,357);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    mesh(w,new T.PlaneGeometry(1.1,2.2),new T.MeshStandardMaterial({map:texture,roughness:1}),0,3.05,.53,false);
  }
}
function doorway(parent,door){
  const mid=(door.lo+door.hi)/2,[x,z]=door.axis==='x'?[mid,door.line]:[door.line,mid];
  const g=group(parent,x,0,z);g.rotation.y=door.axis==='x'?0:Math.PI/2;
  const r=door.width/2,outer=r+.18,shoulder=2.12,s=new T.Shape();
  s.moveTo(-outer,0);s.lineTo(outer,0);s.lineTo(outer,shoulder);
  s.absarc(0,shoulder,outer,0,Math.PI,false);s.lineTo(-outer,0);
  // The opening meets the floor. A single U-shaped profile avoids an
  // accidental threshold mesh sealing the portal.
  const border=new T.Shape();
  border.moveTo(-outer,0);border.lineTo(-outer,shoulder);
  border.absarc(0,shoulder,outer,Math.PI,0,true);
  border.lineTo(outer,0);border.lineTo(r,0);border.lineTo(r,shoulder);
  border.absarc(0,shoulder,r,0,Math.PI,false);border.lineTo(-r,0);border.closePath();
  mesh(g,new T.ExtrudeGeometry(border,{depth:.34,bevelEnabled:false,curveSegments:24}),palette.trim,0,0,-.17);
  for(const side of [-1,1]){
    box(g,side*(r+.09),.24,0,.18,.48,.50,palette.stone);
  }
  box(g,0,.02,0,door.width,.035,.34,palette.gold,false);
}
function floor(parent,space){
  const [x,z]=space.center,[w,d]=space.size;
  box(parent,x,-.35,z,w,.65,d,palette.dark);
  const nx=Math.ceil(w),nz=Math.ceil(d),tw=w/nx,td=d/nz,tiles=palette.floor.map(()=>[]);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const tx=space.minX+tw*(i+.5),tz=space.minZ+td*(j+.5);
    tiles[Math.floor(rng(Math.round(tx*101)+Math.round(tz*17))*tiles.length)].push([tx,tz]);
  }
  tiles.forEach((positions,i)=>{
    if(!positions.length)return;
    const instance=new T.InstancedMesh(cube,palette.floor[i],positions.length),dummy=new T.Object3D();
    positions.forEach(([tx,tz],j)=>{dummy.position.set(tx,-.022,tz);dummy.scale.set(tw-.012,.07,td-.012);dummy.updateMatrix();instance.setMatrixAt(j,dummy.matrix);});
    instance.receiveShadow=true;parent.add(instance);
  });
}
function createDisplay(parent,display,glowMaterial){
  const {x,z,width:w,depth:d,height:h,lit,type}=display;
  const g=group(parent,x,0,z);g.rotation.y=display.rotation*Math.PI/180;
  const bodyMat=display.color?mat(display.color):palette.plinth;
  if(lit){
    const pool=mesh(g,new T.PlaneGeometry(w+1.8,d+1.8),glowMaterial,0,.075,0,false);pool.rotation.x=-Math.PI/2;
    const glow=new T.PointLight('#ffc47a',2.5,3.7,2);glow.position.set(0,.22,0);g.add(glow);
  }
  if(type==='table'){
    const leg= Math.min(.18,w*.15,d*.15);
    for(const a of [-1,1])for(const b of [-1,1])box(g,a*(w/2-leg), (h-.15)/2,b*(d/2-leg),leg,h-.15,leg,bodyMat);
    box(g,0,h-.19,0,w-.10,.18,d-.10,palette.wood);
    box(g,0,h-.06,0,w,.12,d,palette.ivory);
    if(lit)box(g,0,h-.24,0,w-.18,.05,d-.18,palette.light,false);
    if(display.exhibit)box(g,0,h-.19,d/2+.01,Math.min(.65,w*.4),.14,.045,palette.gold);
  }else{
    box(g,0,.08,0,w-.08,.16,d-.08,palette.gold);
    if(lit)box(g,0,.17,0,w-.12,.075,d-.12,palette.light,false);
    const bodyH=h-.29;
    box(g,0,.19+bodyH/2,0,w-.22,bodyH,d-.22,bodyMat);
    box(g,0,h-.15,0,w,.15,d,palette.ivory);
    box(g,0,h-.04,0,w-.32,.08,d-.32,palette.trim);
    if(display.exhibit)box(g,0,h*.48,d/2-.085,Math.min(.66,w*.45),.27,.065,palette.gold);
  }
  const anchor=group(g,0,h,0);
  return {g,anchor};
}
export function createMuseum(scene,plan){
  const room=group(scene);
  for(const space of plan.spaces)floor(room,space);
  for(const segment of plan.walls)wall(room,segment);
  for(const door of plan.doors)doorway(room,door);
  for(const r of plan.rugs){
    box(room,r.x,.027,r.z,r.width,.035,r.depth,palette.edge,false);
    box(room,r.x,.049,r.z,r.width-.16,.02,r.depth-.16,r.color?mat(r.color):palette.rug,false);
  }
  for(const prop of plan.props){
    if(prop.type==='plant')plant(room,prop.x,prop.z,prop.scale);
    else {const b=bench(room,prop.x,prop.z,prop.rotation*Math.PI/180);b.scale.setScalar(prop.scale);}
  }
  const anchors=new Map(),markers=new Map(),pedestals=new Map(),fixtures=new Map();
  const glowCanvas=document.createElement('canvas');glowCanvas.width=128;glowCanvas.height=128;
  const glowCtx=glowCanvas.getContext('2d'),gradient=glowCtx.createRadialGradient(64,64,16,64,64,64);
  gradient.addColorStop(0,'rgba(255,175,68,0.7)');gradient.addColorStop(.5,'rgba(255,175,68,0.22)');gradient.addColorStop(1,'rgba(255,175,68,0)');
  glowCtx.fillStyle=gradient;glowCtx.fillRect(0,0,128,128);
  const glowMap=new T.CanvasTexture(glowCanvas);glowMap.colorSpace=T.SRGBColorSpace;
  const glowMaterial=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  for(const display of plan.displays){
    const {g,anchor}=createDisplay(room,display,glowMaterial);
    fixtures.set(display.id,g);
    if(!display.exhibit)continue;
    anchors.set(display.exhibit,anchor);pedestals.set(display.exhibit,g);
    markers.set(display.exhibit,new T.Vector3(display.x,display.height+display.displayHeight+.45,display.z));
  }
  return {room,anchors,markers,pedestals,fixtures};
}
function limb(parent,x,y,z,w,h,d,m){
  const pivot=group(parent,x,y,z);box(pivot,0,-h/2,0,w,h,d,m);return pivot;
}
const skin=mat('#dbad85'), hair=mat('#30282a'), shirt=mat('#e3d2b4'), pants=mat('#455e78'), shoe=mat('#332d30'), bag=mat('#a66c40'), bagLight=mat('#bb8f58');
export function createVisitor(parent){
  const body=group(parent);
  const leftLeg=limb(body,-.15,.53,0,.22,.45,.24,pants),rightLeg=limb(body,.15,.53,0,.22,.45,.24,pants);
  for(const l of [leftLeg,rightLeg])box(l,0,-.41,.065,.24,.16,.35,shoe);
  box(body,0,.72,0,.55,.48,.35,shirt);
  const leftArm=limb(body,-.355,.91,0,.18,.36,.25,shirt), rightArm=limb(body,.355,.91,0,.18,.36,.25,shirt);
  for(const a of [leftArm,rightArm])box(a,0,-.35,0,.19,.16,.22,skin);
  box(body,0,1.22,.01,.69,.60,.59,skin);
  box(body,0,1.52,-.015,.76,.17,.67,hair);
  box(body,0,1.37,-.24,.76,.39,.22,hair);
  box(body,-.30,1.37,-.08,.17,.40,.54,hair);
  box(body,.30,1.39,-.13,.16,.35,.45,hair);
  box(body,-.13,1.51,.23,.28,.21,.23,hair);
  box(body,.20,1.53,.06,.20,.22,.44,hair);
  for(const x of [-.15,.15])box(body,x,1.27,.317,.072,.10,.024,hair,false);
  box(body,0,1.10,.321,.11,.035,.03,mat('#ad765f'),false);
  box(body,0,.73,-.30,.46,.45,.24,bag);
  box(body,0,.87,-.44,.49,.16,.05,bagLight);
  box(body,0,.64,-.45,.24,.14,.06,bagLight);
  for(const x of [-.20,.20])box(body,x,.79,.19,.06,.39,.055,bag);
  return {body,leftLeg,rightLeg,leftArm,rightArm};
}
const fur=mat('#342d2c'), patch=mat('#bc733f'), cream=mat('#d79d58');
export function createCat(parent){
  const body=group(parent);
  box(body,0,.34,0,.38,.33,.64,fur);
  box(body,-.19,.35,-.09,.026,.21,.20,patch);
  box(body,.19,.40,.08,.025,.18,.19,cream);
  box(body,.09,.52,-.11,.15,.025,.21,patch);
  const legs=[];
  for(const x of [-.125,.125])for(const z of [-.19,.19]){
    legs.push(limb(body,x,.25,z,.13,.23,.13,x>0&&z<0?patch:fur));
  }
  box(body,0,.58,.31,.42,.38,.36,fur);
  box(body,-.11,.62,.495,.17,.19,.025,patch);
  for(const x of [-.135,.135]){
    box(body,x,.81,.31,.14,.19,.15,x>0?patch:fur);
    box(body,x,.81,.395,.07,.11,.03,cream);
    box(body,x*.83,.62,.50,.064,.06,.022,mat('#d8cd71'),false);
  }
  box(body,0,.51,.51,.06,.05,.04,patch,false);
  const tail=group(body,0,.40,-.32);
  box(tail,0,.10,-.12,.105,.30,.11,fur);
  box(tail,0,.28,-.12,.105,.12,.11,patch);
  box(tail,0,.36,-.05,.105,.105,.23,fur);
  return {body,legs,tail};
}
