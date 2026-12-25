import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import rawCatalog from './catalog.json';
import config from './layout.json';
import { compileLayout } from './layout.js';
import { createMuseum, createVisitor, createCat } from './museum.js';
import { loadExhibit, cloneModel, tintModel, releaseClone } from './models.js';
import { createNavigation } from './navigation.js';
import './style.css';
const $=id=>document.getElementById(id);
function boot(){
const plan=compileLayout(config,rawCatalog),catalog=plan.exhibits,navigation=createNavigation(plan);
const {walkable,route}=navigation;
const worldWidth=plan.bounds.maxX-plan.bounds.minX,worldDepth=plan.bounds.maxZ-plan.bounds.minZ;
const worldX=(plan.bounds.minX+plan.bounds.maxX)/2,worldZ=(plan.bounds.minZ+plan.bounds.maxZ)/2;
const scene=new T.Scene();scene.background=new T.Color('#29232b');
const camera=new T.OrthographicCamera(-10,10,10,-10,.1,800);
const canvas=$('museum');
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
catch(error){
  $('loading').hidden=true;$('labels').hidden=true;$('joystick').hidden=true;
  document.querySelector('.camera-tools').hidden=true;document.querySelector('.room-label').hidden=true;document.querySelector('.controls').hidden=true;
  const title=$('collection').querySelector('h2');title.textContent='Collection — list view';
  for(const item of catalog){
    const row=document.createElement('article');row.className='fallback-item';
    const heading=document.createElement('h3');heading.textContent=item.title;
    const description=document.createElement('p');description.textContent=item.description;row.append(heading,description);
    const links=[{name:'Open on MakerWorld',url:item.makerworld},...(item.profiles??[])];
    for(const link of links){try{const u=new URL(link.url);if(u.protocol==='https:'&&(u.hostname==='makerworld.com'||u.hostname.endsWith('.makerworld.com'))){const a=document.createElement('a');a.className='profile-link';a.target='_blank';a.rel='noopener noreferrer';a.href=u.href;a.textContent=link.name+' ↗';row.append(a);}}catch{}}
    $('collection-list').append(row);
  }
  $('counter').textContent=catalog.length+(catalog.length===1?' exhibit':' exhibits');
  $('collection-tab').onclick=()=>{$('collection').showModal();};
  $('gallery-tab').onclick=()=>{$('collection').showModal();};
  $('about-tab').onclick=()=>{$('about').showModal();};
  document.querySelectorAll('.close-modal').forEach(button=>button.onclick=()=>button.closest('dialog').close());
  $('notice').textContent='WebGL unavailable. Browse the collection in list view.';$('notice').hidden=false;
  $('collection').showModal();return;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;
scene.add(new T.HemisphereLight('#fce2c1','#625574',1.5));
const sun=new T.DirectionalLight('#ffcf9c',2.4);sun.position.set(worldX+5,14+Math.max(worldWidth,worldDepth)*.3,worldZ+9);sun.target.position.set(worldX,0,worldZ);scene.add(sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
const shadowExtent=Math.max(worldWidth,worldDepth)*.85;sun.shadow.camera.left=-shadowExtent;sun.shadow.camera.right=shadowExtent;sun.shadow.camera.top=shadowExtent;sun.shadow.camera.bottom=-shadowExtent;sun.shadow.camera.near=.1;sun.shadow.camera.far=shadowExtent*3+30;sun.shadow.normalBias=.035;sun.shadow.bias=-.0002;scene.add(sun);
const fill=new T.DirectionalLight('#aab7f4',.95);fill.position.set(-7,6,-8);scene.add(fill);
const museum=createMuseum(scene,plan),visitor=createVisitor(scene),cat=createCat(scene);
function resetActors(){visitor.body.position.set(plan.spawn.x,0,plan.spawn.z);cat.body.position.set(plan.spawn.petX,0,plan.spawn.petZ);visitor.body.rotation.y=cat.body.rotation.y=plan.spawn.rotation*Math.PI/180;}
resetActors();visitor.body.scale.setScalar(1.23);cat.body.scale.setScalar(1.18);
const models=new Map(),failed=new Set(),labels=new Map(),appearance=new Map();
let currentSpace=plan.byId.get(plan.spawn.space),overview=false,viewSize=0,roomDestination=null;
const target=new T.Vector3(currentSpace.center[0],1.7,currentSpace.center[1]);
const roomSelect=$('room-select');
for(const space of plan.spaces){const option=document.createElement('option');option.value=space.id;option.textContent=space.name;roomSelect.append(option);}
function showRoom(){ $('room-current').textContent=currentSpace.name;roomSelect.value=roomDestination??currentSpace.id; }
showRoom();
const cameraOffset=new T.Vector3(22,23,22);
let zoom=1, path=[],destinationExhibit=null,near=null,selected=null,inspector=null,previewModel=null,previewStage=null,previewControls=null,previewCamera=null,previewRenderer=null;
let paused=false;
const keys=new Set(),joy={x:0,y:0};
const forward=new T.Vector3(-1,0,-1).normalize(),right=new T.Vector3(1,0,-1).normalize();
function desiredView(){
  const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/Math.max(1,h);
  const [width,depth]=overview?[worldWidth,worldDepth]:currentSpace.size;
  const projected=(width+depth)/Math.sqrt(2);
  return (overview?Math.max(projected/aspect+3,projected*.6+6):w<=700?22:Math.max(17,projected/aspect+4,projected*.6+7.5))/zoom;
}
function frameCamera(){
  const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
  camera.left=-viewSize*aspect/2;camera.right=viewSize*aspect/2;camera.top=viewSize/2;camera.bottom=-viewSize/2;
  const extent=overview?Math.max(worldWidth,worldDepth):Math.max(...currentSpace.size);
  camera.position.copy(cameraOffset).multiplyScalar(Math.max(1,extent/24)).add(target);camera.lookAt(target);camera.updateProjectionMatrix();
}
function updateCamera(){
  viewSize=desiredView();frameCamera();
  renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
}
window.addEventListener('resize',updateCamera);updateCamera();
function resizePreview(){
  if(!previewRenderer)return;
  const el=$('preview'),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
  previewRenderer.setSize(w,h,false);previewCamera.aspect=w/h;previewCamera.updateProjectionMatrix();
}
new ResizeObserver(resizePreview).observe($('preview'));
function message(text){
  const n=$('notice');n.textContent=text;n.hidden=false;clearTimeout(message.timer);message.timer=setTimeout(()=>n.hidden=true,3600);
}
function showGallery(){if($('collection').open)$('collection').close();if($('about').open)$('about').close();closePanel();}
function closePanel(){
  const wasOpen=!!selected;
  $('panel').hidden=true;selected=null;paused=false;if(wasOpen)canvas.focus({preventScroll:true});
  if(previewModel){previewStage?.remove(previewModel);releaseClone(previewModel);previewModel=null;}
}
function clearMove(){keys.clear();joy.x=joy.y=0;path=[];destinationExhibit=null;roomDestination=null;showRoom();$('joystick-knob').style.transform='';}
function setTab(tab){for(const id of ['gallery','collection','about'])$(id+'-tab').classList.toggle('active',id===tab);}
$('gallery-tab').onclick=()=>{showGallery();setTab('gallery');};
for(const id of ['collection','about']){
  $(id+'-tab').onclick=()=>{closePanel();clearMove();$(id).showModal();setTab(id);};
  $(id).addEventListener('close',()=>setTab('gallery'));
  $(id).querySelectorAll('.close-modal').forEach(b=>b.onclick=()=>$(id).close());
}
$('close-panel').onclick=closePanel;
$('zoom-in').onclick=()=>{zoom=Math.min(1.7,zoom+.15);updateCamera();};
$('zoom-out').onclick=()=>{zoom=Math.max(.75,zoom-.15);updateCamera();};
$('reset').onclick=()=>{closePanel();clearMove();resetActors();petPath=[];petReroute=0;zoom=1;overview=false;$('overview').setAttribute('aria-pressed','false');currentSpace=plan.byId.get(plan.spawn.space);showRoom();target.set(currentSpace.center[0],1.7,currentSpace.center[1]);updateCamera();};
$('overview').onclick=()=>{overview=!overview;$('overview').setAttribute('aria-pressed',String(overview));updateCamera();};
roomSelect.onchange=()=>{const room=plan.byId.get(roomSelect.value);closePanel();clearMove();path=navigation.routeToSpace(visitor.body.position,room);
  if(path.length){roomDestination=room.id;showRoom();}else message('No walking route found.');
  canvas.focus({preventScroll:true});
};
function initPreview(){
  if(previewRenderer)return;
  const el=$('preview');
  previewRenderer=new T.WebGLRenderer({canvas:el,antialias:true,alpha:true});
  previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));
  previewRenderer.toneMapping=T.ACESFilmicToneMapping;previewRenderer.toneMappingExposure=1.18;
  previewStage=new T.Scene();previewStage.add(new T.HemisphereLight('#fff1d4','#736f98',2.5));
  const d=new T.DirectionalLight('#ffdbb1',2.7);d.position.set(4,6,5);previewStage.add(d);
  const r=new T.DirectionalLight('#a4b7f7',1.15);r.position.set(-4,2,-5);previewStage.add(r);
  previewCamera=new T.PerspectiveCamera(36,1,.01,100);
  previewControls=new OrbitControls(previewCamera,el);previewControls.enableDamping=true;previewControls.enablePan=false;
  previewControls.minDistance=2;previewControls.maxDistance=18;
}
function framePreview(){
  if(!previewModel)return;
  const b=new T.Box3().setFromObject(previewModel),size=b.getSize(new T.Vector3()),centre=b.getCenter(new T.Vector3());
  const dist=Math.max(size.x,size.y,size.z)*2.65;
  previewCamera.position.copy(centre).add(new T.Vector3(.75,.40,1).normalize().multiplyScalar(dist));
  previewControls.target.copy(centre);previewControls.minDistance=dist*.45;previewControls.maxDistance=dist*2.6;previewControls.update();
}
$('reset-view').onclick=framePreview;
function changeScale(value){
  if(!selected)return;
  const data=appearance.get(selected.id);data.scale=+value;
  $('scale-value').value=data.scale.toFixed(2).replace(/0$/,'')+'×';
  const model=models.get(selected.id),anchor=museum.anchors.get(selected.id);
  if(model&&anchor)anchor.scale.setScalar(data.scale);
  if(previewModel)previewModel.scale.setScalar(data.baseScale*data.scale);
  const marker=museum.markers.get(selected.id);if(marker&&anchor)marker.y=anchor.parent.position.y+anchor.position.y+selected.displayHeight*data.scale+.45;
}
$('scale').oninput=e=>changeScale(e.target.value);
function chooseVariant(variant){
  if(!selected)return;
  const data=appearance.get(selected.id);data.variant=variant.name;
  if(models.get(selected.id))tintModel(models.get(selected.id),variant.color);
  if(previewModel)tintModel(previewModel,variant.color);
  for(const b of $('variants').children){const active=b.dataset.name===variant.name;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));}
  updateLinks();
}
function validLink(url){try{const u=new URL(url);return u.protocol==='https:'&&(u.hostname==='makerworld.com'||u.hostname.endsWith('.makerworld.com'));}catch{return false;}}
function updateLinks(){
  const data=appearance.get(selected.id),variant=selected.variants?.find(v=>v.name===data.variant);
  const chosen=variant?.makerworld??selected.makerworld;
  $('makerworld').hidden=!validLink(chosen);$('unpublished').hidden=validLink(chosen);
  if(validLink(chosen))$('makerworld').href=chosen;else $('makerworld').removeAttribute('href');
  $('profiles').replaceChildren();
  for(const p of selected.profiles??[]){
    if(!validLink(p.url)||p.variant&&p.variant!==data.variant)continue;
    const a=document.createElement('a');a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';a.className='profile-link';a.textContent=p.name+' ↗';$('profiles').append(a);
  }
  if($('profiles').children.length)$('unpublished').hidden=true;
}
function inspect(item){
  if(!item)return;
  if($('collection').open)$('collection').close();
  clearMove();selected=item;paused=true;$('panel').hidden=false;
  $('title').textContent=item.title;$('category').textContent=item.category;$('description').textContent=item.description;
  $('model-status').textContent=failed.has(item.id)?'Preview unavailable: verify the model file.':'Source-derived preview · presentation scale only.';
  const data=appearance.get(item.id);
  $('variants').replaceChildren();
  $('variant-section').hidden=!(item.variants?.length);
  for(const variant of item.variants??[]){
    const b=document.createElement('button');b.className='swatch';b.dataset.name=variant.name;
    const active=variant.name===data.variant;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active));
    const sw=document.createElement('i');sw.style.background=variant.color;b.append(sw,document.createTextNode(variant.name));b.onclick=()=>chooseVariant(variant);$('variants').append(b);
  }
  $('scale').value=data.scale;updateLinks();
  try{
    initPreview();
    if(previewModel){previewStage.remove(previewModel);releaseClone(previewModel);previewModel=null;}
    const source=models.get(item.id);
    if(source){
      previewModel=cloneModel(source);previewStage.add(previewModel);
      previewModel.scale.setScalar(data.baseScale*data.scale);
    }
    resizePreview();framePreview();
  }catch(e){console.error(e);$('model-status').textContent='3D inspector is unavailable on this device.';}
  changeScale(data.scale);
  $('close-panel').focus({preventScroll:true});
}
function nearest(){
  let best=null,d=Infinity;
  const pos=visitor.body.position;
  for(const item of catalog){
    const p=item.placement;if(!p||plan.spaceAt(pos.x,pos.z)?.id!==p.space)continue;
    const dist=Math.hypot(Math.max(0,Math.abs(pos.x-p.x)-p.hx),Math.max(0,Math.abs(pos.z-p.z)-p.hz));
    if(dist<d){d=dist;best=item;}
  }
  return d<1.1?best:null;
}
function walkTo(item){
  closePanel();clearMove();
  if(!item.placement){inspect(item);return;}
  path=navigation.routeToDisplay(visitor.body.position,item.placement);
  destinationExhibit=item;
  if(!path.length){destinationExhibit=null;message('No walking route found. Open Collection to inspect this model.');}
}
for(const item of catalog){
  if(item.placement){
    const b=document.createElement('button');b.className='exhibit-label';b.setAttribute('aria-label','Walk to '+item.title);
    const s=document.createElement('span');s.textContent='E';s.className='shortcut';b.append(s,document.createTextNode(item.title));
    b.onclick=()=>{if(near?.id===item.id)inspect(item);else walkTo(item);};$('labels').append(b);labels.set(item.id,b);
  }
  const row=document.createElement('button');row.className='collection-item';
  const dot=document.createElement('i');dot.style.background=item.color??'#ddd';
  const content=document.createElement('div');const name=document.createElement('strong');name.textContent=item.title;const sub=document.createElement('small');sub.textContent=item.category+(item.placement?' · '+plan.byId.get(item.placement.space).name:'');content.append(name,sub);
  const arrow=document.createElement('span');arrow.textContent='›';row.append(dot,content,arrow);row.style.gridTemplateColumns='12px 1fr 15px';row.style.display='grid';row.onclick=()=>inspect(item);$('collection-list').append(row);
  appearance.set(item.id,{scale:1,baseScale:1,variant:item.variants?.[0]?.name??null});
}
$('counter').textContent=catalog.length+(catalog.length===1?' exhibit':' exhibits');
async function prepare(){
  await Promise.all(catalog.map(async item=>{
    try{
      const model=await loadExhibit(item);appearance.get(item.id).baseScale=model.scale.x;
      museum.anchors.get(item.id)?.add(model);models.set(item.id,model);
    }catch(e){failed.add(item.id);console.error(e);if(labels.has(item.id))labels.get(item.id).title='Model preview unavailable';}
  }));
  $('loading').hidden=true;
  if(failed.size)message(failed.size+' model preview(s) could not load.');
}
prepare();
const moveKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const k=e.key.toLowerCase();
  if(k==='escape'){if(selected){closePanel();e.preventDefault();}return;}
  if($('collection').open||$('about').open||paused||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;
  if(moveKeys.has(k)){e.preventDefault();keys.add(k);path=[];destinationExhibit=null;roomDestination=null;showRoom();}
  if(k==='e'&&!e.repeat){inspect(near);e.preventDefault();}
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',clearMove);
const raycaster=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3();
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  canvas.focus({preventScroll:true});
  if(selected){closePanel();return;}
  const rect=canvas.getBoundingClientRect(),ndc=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
  raycaster.setFromCamera(ndc,camera);
  for(const intersection of raycaster.intersectObjects([...museum.pedestals.values()],true)){
    let node=intersection.object;
    while(node){
      const found=catalog.find(item=>museum.pedestals.get(item.id)===node);
      if(found){if(near?.id===found.id)inspect(found);else walkTo(found);return;}
      node=node.parent;
    }
  }
  if(raycaster.ray.intersectPlane(plane,hit)){
    if(plan.spaceAt(hit.x,hit.z)){path=route(visitor.body.position,hit);destinationExhibit=null;roomDestination=null;showRoom();}
  }
});
const joystick=$('joystick');
function joystickMove(e){
  const box=joystick.getBoundingClientRect(),x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2;
  const len=Math.max(1,Math.hypot(x,y)/27);joy.x=x/len/27;joy.y=y/len/27;$('joystick-knob').style.transform='translate('+x/len+'px,'+y/len+'px)';
}
joystick.addEventListener('pointerdown',e=>{joystick.setPointerCapture(e.pointerId);path=[];destinationExhibit=null;roomDestination=null;showRoom();joystickMove(e);});
joystick.addEventListener('pointermove',e=>{if(joystick.hasPointerCapture(e.pointerId))joystickMove(e);});
for(const name of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(name,()=>{joy.x=joy.y=0;$('joystick-knob').style.transform='';});
const move=new T.Vector3(),tmp=new T.Vector3(),petTarget=new T.Vector3();
let previous=performance.now();const cameraGoal=new T.Vector3();
let t=0,petPath=[],petReroute=0;
function rotateTowards(obj,direction,dt){
  const wanted=Math.atan2(direction.x,direction.z),delta=Math.atan2(Math.sin(wanted-obj.rotation.y),Math.cos(wanted-obj.rotation.y));obj.rotation.y+=delta*Math.min(1,dt*14);
}
function animate(){
  requestAnimationFrame(animate);
  const now=performance.now(),dt=Math.min((now-previous)/1000,.05);previous=now;t+=dt;
  move.set(0,0,0);let stride=dt*3.4;
  if(!paused&&!$('collection').open&&!$('about').open){
    const f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))-joy.y;
    const r=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+joy.x;
    if(f||r){move.copy(forward).multiplyScalar(f).addScaledVector(right,r);if(move.length()>1)move.normalize();}
    else if(path.length){
      const p=path[0];move.set(p.x-visitor.body.position.x,0,p.z-visitor.body.position.z);
      if(move.length()<.06){path.shift();move.set(0,0,0);}
      else {stride=Math.min(stride,move.length());move.normalize();}
    }
    const moving=move.lengthSq()>0;
    if(moving){
      const pos=visitor.body.position,dx=move.x*stride,dz=move.z*stride;
      if(walkable(pos.x+dx,pos.z))pos.x+=dx;
      if(walkable(pos.x,pos.z+dz))pos.z+=dz;
      rotateTowards(visitor.body,move,dt);
    }
    const swing=moving?Math.sin(t*12)*.52:0;
    visitor.leftLeg.rotation.x=swing;visitor.rightLeg.rotation.x=-swing;visitor.leftArm.rotation.x=-swing*.7;visitor.rightArm.rotation.x=swing*.7;
    visitor.body.position.y=moving?Math.abs(Math.sin(t*12))*.055:0;
    if(!path.length&&destinationExhibit){const item=destinationExhibit;destinationExhibit=null;inspect(item);}
    near=nearest();
    // The pet follows using the same obstacle-aware routes as the visitor.
    const cp=cat.body.position,vp=visitor.body.position;
    const distance=Math.hypot(cp.x-vp.x,cp.z-vp.z);
    petReroute-=dt;
    if(distance>1.45&&petReroute<=0){petPath=route(cp,vp,.19);petReroute=.48;}
    let petMoving=false;
    if(distance>1.05&&petPath.length){
      const p=petPath[0];petTarget.set(p.x-cp.x,0,p.z-cp.z);
      if(petTarget.length()<.17)petPath.shift();
      else{
        petTarget.normalize();const dx=petTarget.x*dt*2.9,dz=petTarget.z*dt*2.9;
        if(walkable(cp.x+dx,cp.z,.19))cp.x+=dx;
        if(walkable(cp.x,cp.z+dz,.19))cp.z+=dz;
        rotateTowards(cat.body,petTarget,dt);petMoving=true;
      }
    }
    cat.legs.forEach((l,i)=>l.rotation.x=petMoving?Math.sin(t*15+i*Math.PI)*.45:0);cat.tail.rotation.z=Math.sin(t*3)*.3;
  }
  const space=plan.spaceAt(visitor.body.position.x,visitor.body.position.z);
  if(space&&space!==currentSpace){currentSpace=space;showRoom();}
  if(!path.length&&roomDestination){roomDestination=null;showRoom();}
  if(overview)cameraGoal.set(worldX,1.7,worldZ);
  else if(canvas.clientWidth<=700||zoom>1.25)cameraGoal.set(visitor.body.position.x,1.5,visitor.body.position.z);
  else cameraGoal.set(currentSpace.center[0],1.7,currentSpace.center[1]);
  target.lerp(cameraGoal,Math.min(1,dt*6));
  viewSize=T.MathUtils.lerp(viewSize,desiredView(),Math.min(1,dt*5));
  frameCamera();
  renderer.render(scene,camera);
  for(const item of catalog){
    const marker=museum.markers.get(item.id),label=labels.get(item.id);
    if(!marker||!label)continue;
    tmp.copy(marker).project(camera);label.style.left=(tmp.x*.5+.5)*canvas.clientWidth+'px';label.style.top=(-tmp.y*.5+.5)*canvas.clientHeight+'px';label.style.visibility=tmp.z>1||Math.abs(tmp.x)>1.1||Math.abs(tmp.y)>1.1?'hidden':'visible';label.classList.toggle('near',near?.id===item.id&&!selected);
  }
  if(selected&&previewRenderer){previewControls.update();previewRenderer.render(previewStage,previewCamera);}
}
animate();

}
boot();
