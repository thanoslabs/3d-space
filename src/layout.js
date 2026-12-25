// Pure, versioned JSON floor-plan compiler. Renderer and navigation consume
// the very same geometry, so walls, door apertures and fixture extents agree.
const EPS=1e-6;
const ID=/^[a-z0-9][a-z0-9-]*$/;
const STYLES=new Set(['windowed','solid','cutaway']);
const SIDES=['north','east','south','west'];
const finite=n=>Number.isFinite(n);
const same=(a,b)=>Math.abs(a-b)<EPS;
const fail=message=>{throw new Error('Layout: '+message);};
function pair(value,label,min=-Infinity,max=Infinity){
  if(!Array.isArray(value)||value.length!==2||!value.every(n=>finite(n)&&n>=min&&n<=max))fail(label+' must be two finite numbers in range');
  return value;
}
function identifier(value,label){
  if(typeof value!=='string'||!ID.test(value))fail(label+' must be a lowercase ID');
  return value;
}
function number(value,label,min,max){
  if(!finite(value)||value<min||value>max)fail(label+' must be between '+min+' and '+max);
  return value;
}
function list(value,label){if(value==null)return [];if(!Array.isArray(value))fail(label+' must be an array');return value;}
function rotation(value,label){
  value=value??0;
  if(!Number.isInteger(value)||value%90!==0)fail(label+' must be a multiple of 90 degrees');
  return ((value%360)+360)%360;
}
function colour(value,label){
  if(value!=null&&!/^#[0-9a-f]{6}$/i.test(value))fail(label+' must be a hex colour');
  return value;
}
function rectangle(x,z,w,d){return {x,z,hx:w/2,hz:d/2};}
function intersect(a,b,margin=0){return Math.abs(a.x-b.x)<a.hx+b.hx+margin-EPS&&Math.abs(a.z-b.z)<a.hz+b.hz+margin-EPS;}
function contains(space,x,z,margin=0){
  return x>=space.minX+margin-EPS&&x<=space.maxX-margin+EPS&&z>=space.minZ+margin-EPS&&z<=space.maxZ-margin+EPS;
}
function fit(space,rect,label,margin=0){
  if(!contains(space,rect.x-rect.hx,rect.z-rect.hz,margin)||!contains(space,rect.x+rect.hx,rect.z+rect.hz,margin))fail(label+' extends outside '+space.id);
}
function edges(space){
  return [
    {space:space.id,side:'north',axis:'x',line:space.minZ,lo:space.minX,hi:space.maxX},
    {space:space.id,side:'south',axis:'x',line:space.maxZ,lo:space.minX,hi:space.maxX},
    {space:space.id,side:'west',axis:'z',line:space.minX,lo:space.minZ,hi:space.maxZ},
    {space:space.id,side:'east',axis:'z',line:space.maxX,lo:space.minZ,hi:space.maxZ}
  ].map(e=>({...e,style:space.walls[e.side]}));
}
function edgeRect(edge,halfThickness=.18){
  const mid=(edge.lo+edge.hi)/2,length=edge.hi-edge.lo;
  return edge.axis==='x'?{x:mid,z:edge.line,hx:length/2,hz:halfThickness}:{x:edge.line,z:mid,hx:halfThickness,hz:length/2};
}
function worldPosition(space,pos,label){
  pair(pos,label);return [space.center[0]+pos[0],space.center[1]+pos[1]];
}
export function compileLayout(config,catalog=[]){
  if(config?.version!==1)fail('unsupported version; expected 1');
  if(typeof config.name!=='string'||!config.name.trim())fail('name is required');
  if(!Array.isArray(config.spaces)||!config.spaces.length)fail('at least one space is required');
  const models=new Map(catalog.map(item=>[item.id,item]));
  const spaces=[],byId=new Map(),placementByExhibit=new Map(),displays=[],props=[],rugs=[],fixtureIds=new Set();
  for(const raw of config.spaces){
    const id=identifier(raw.id,'space ID');
    if(byId.has(id))fail('duplicate space '+id);
    if(!['room','corridor'].includes(raw.type))fail(id+' has invalid type');
    if(typeof raw.name!=='string'||!raw.name.trim())fail(id+' needs a name');
    const [x,z]=pair(raw.center,id+' center',-200,200),[width,depth]=pair(raw.size,id+' size',2.4,60);
    const defaults={north:raw.type==='room'?'windowed':'solid',west:raw.type==='room'?'windowed':'solid',south:'cutaway',east:'cutaway'};
    const walls={...defaults,...raw.walls};
    if(Object.keys(walls).some(side=>!SIDES.includes(side)||!STYLES.has(walls[side])))fail(id+' has invalid wall style or side');
    const space={id,name:raw.name,type:raw.type,center:[x,z],size:[width,depth],walls,minX:x-width/2,maxX:x+width/2,minZ:z-depth/2,maxZ:z+depth/2};
    if(spaces.some(other=>intersect(rectangle(x,z,width,depth),rectangle(...other.center,...other.size))))fail(id+' overlaps another space');
    spaces.push(space);byId.set(id,space);
    for(const [i,r] of list(raw.rugs,id+' rugs').entries()){
      const [rx,rz]=worldPosition(space,r.position,id+' rug '+i+' position'),[w,d]=pair(r.size,id+' rug size',.3,60);
      fit(space,rectangle(rx,rz,w,d),id+' rug '+i);
      rugs.push({space:id,x:rx,z:rz,width:w,depth:d,color:colour(r.color,id+' rug color')});
    }
    for(const [i,p] of list(raw.props,id+' props').entries()){
      if(!['plant','bench'].includes(p.type))fail(id+' prop '+i+' has unknown type');
      const [px,pz]=worldPosition(space,p.position,id+' prop position'),scale=number(p.scale??1,id+' prop scale',.4,2.5),yaw=rotation(p.rotation,id+' prop rotation');
      const [w,d]=p.type==='plant'?[.88,.88]:[2.2,.72],rect=rectangle(px,pz,(yaw%180?d:w)*scale,(yaw%180?w:d)*scale);
      fit(space,rect,id+' prop '+i,.18);
      props.push({space:id,type:p.type,scale,rotation:yaw,...rect});
    }
    for(const d of list(raw.displays,id+' displays')){
      const displayId=identifier(d.id,id+' display ID');
      if(fixtureIds.has(displayId))fail('duplicate display '+displayId);
      fixtureIds.add(displayId);
      if(!['plinth','table'].includes(d.type))fail(displayId+' has unknown display type');
      const [dx,dz]=worldPosition(space,d.position,displayId+' position'),[w,dep]=pair(d.size,displayId+' size',.7,12);
      const height=number(d.height,displayId+' height',.35,4),yaw=rotation(d.rotation,displayId+' rotation');
      if(d.lit!=null&&typeof d.lit!=='boolean')fail(displayId+' lit must be boolean');
      const rect=rectangle(dx,dz,yaw%180?dep:w,yaw%180?w:dep);
      fit(space,rect,displayId,.22);
      let exhibit=null;
      if(d.exhibit!=null){
        const item=models.get(d.exhibit);
        if(!item)fail(displayId+' references unknown exhibit '+d.exhibit);
        if(placementByExhibit.has(item.id))fail('exhibit '+item.id+' is placed more than once');
        exhibit=item.id;
      }
      const displayHeight=number(d.displayHeight??models.get(exhibit)?.displayHeight??1.5,displayId+' displayHeight',.15,8);
      const display={id:displayId,space:id,type:d.type,exhibit,width:w,depth:dep,height,displayHeight,rotation:yaw,lit:d.lit??true,color:colour(d.color,displayId+' color'),...rect};
      displays.push(display);
      if(exhibit)placementByExhibit.set(exhibit,display);
    }
  }
  const fixtures=[...props,...displays];
  for(let i=0;i<fixtures.length;i++)for(let j=0;j<i;j++){
    const a=fixtures[i],b=fixtures[j];
    if(intersect(a,b,.05))fail('overlapping fixtures in '+a.space+' ('+(a.id??a.type)+', '+(b.id??b.type)+')');
  }
  const allEdges=spaces.flatMap(edges),doors=[],doorIds=new Set();
  for(const raw of list(config.connections,'connections')){
    const id=identifier(raw.id,'connection ID');
    if(doorIds.has(id))fail('duplicate connection '+id);doorIds.add(id);
    if(!Array.isArray(raw.between)||raw.between.length!==2||raw.between[0]===raw.between[1]||!raw.between.every(id=>byId.has(id)))fail(id+' must connect two existing spaces');
    const [a,b]=raw.between;
    const first=allEdges.filter(e=>e.space===a),second=allEdges.filter(e=>e.space===b);
    const common=first.flatMap(e=>second.filter(o=>e.axis===o.axis&&same(e.line,o.line)&&e.side!==o.side&&Math.min(e.hi,o.hi)-Math.max(e.lo,o.lo)>EPS).map(o=>({axis:e.axis,line:e.line,lo:Math.max(e.lo,o.lo),hi:Math.min(e.hi,o.hi)})));
    if(common.length!==1)fail(id+' spaces must share a straight boundary; add a corridor to bridge a gap');
    const overlap=common[0],width=number(raw.width,id+' width',1.3,12),offset=number(raw.offset??0,id+' offset',-60,60);
    const mid=(overlap.lo+overlap.hi)/2+offset,lo=mid-width/2,hi=mid+width/2;
    if(lo<overlap.lo+.12-EPS||hi>overlap.hi-.12+EPS)fail(id+' doorway does not fit the shared boundary');
    const door={id,between:[a,b],axis:overlap.axis,line:overlap.line,lo,hi,width};
    if(doors.some(o=>o.axis===door.axis&&same(o.line,door.line)&&Math.min(o.hi,hi)-Math.max(o.lo,lo)>-.12))fail(id+' overlaps another doorway');
    const landing=edgeRect(door,1.0);
    if(fixtures.some(f=>intersect(landing,f,.15)))fail(id+' doorway is blocked by a fixture');
    doors.push(door);
  }
  // Partition collinear boundaries at every shared edge and aperture. Shared
  // walls render once; no connection means a solid collision barrier.
  const lines=new Map();
  for(const edge of allEdges){
    const key=edge.axis+':'+Number(edge.line.toFixed(6));
    if(!lines.has(key))lines.set(key,[]);
    lines.get(key).push(edge);
  }
  const walls=[];
  for(const line of lines.values()){
    const first=line[0],openings=doors.filter(d=>d.axis===first.axis&&same(d.line,first.line));
    const points=[...line,...openings].flatMap(e=>[Number(e.lo.toFixed(6)),Number(e.hi.toFixed(6))]);
    const stops=[...new Set(points)].sort((a,b)=>a-b);
    for(let i=1;i<stops.length;i++){
      const lo=stops[i-1],hi=stops[i],mid=(lo+hi)/2,owners=line.filter(e=>mid>e.lo-EPS&&mid<e.hi+EPS);
      if(!owners.length||hi-lo<EPS||openings.some(d=>mid>d.lo&&mid<d.hi))continue;
      // The cutaway side wins on an internal partition to keep avatars visible.
      const owner=owners.find(e=>e.style==='cutaway')??owners[0];
      const style=owners.length>1?(owners.some(e=>e.style==='cutaway')?'cutaway':'solid'):owner.style;
      const segment={axis:first.axis,line:first.line,lo,hi,style,side:owner.side,space:owner.space};
      const prev=walls.at(-1);
      if(prev&&prev.axis===segment.axis&&same(prev.line,segment.line)&&same(prev.hi,lo)&&prev.style===style&&prev.side===owner.side&&prev.space===owner.space)prev.hi=hi;
      else walls.push(segment);
    }
  }
  const spawnSpace=byId.get(config.spawn?.space);
  if(!spawnSpace)fail('spawn.space must reference a space');
  const [sx,sz]=worldPosition(spawnSpace,config.spawn.position,'spawn position');
  const [ox,oz]=pair(config.spawn.petOffset??[-.8,.5],'pet offset',-5,5);
  const spawn={space:spawnSpace.id,x:sx,z:sz,rotation:number(config.spawn.rotation??180,'spawn rotation',-360,360),petX:sx+ox,petZ:sz+oz};
  fit(spawnSpace,rectangle(sx,sz,.8,.8),'spawn',.18);
  fit(spawnSpace,rectangle(spawn.petX,spawn.petZ,.5,.5),'pet spawn',.18);
  const barriers=walls.map(w=>({...edgeRect(w),kind:'wall'})),obstacles=[...barriers,...fixtures];
  if(obstacles.some(f=>intersect(f,rectangle(sx,sz,.6,.6))||intersect(f,rectangle(spawn.petX,spawn.petZ,.4,.4))))fail('spawn is blocked');
  const reachable=new Set([spawn.space]);
  for(let changed=true;changed;){
    changed=false;
    for(const d of doors)if(reachable.has(d.between[0])!==reachable.has(d.between[1])){d.between.forEach(s=>reachable.add(s));changed=true;}
  }
  if(reachable.size!==spaces.length)fail('all spaces must connect to spawn; disconnected: '+spaces.filter(s=>!reachable.has(s.id)).map(s=>s.id).join(', '));
  const bounds={minX:Math.min(...spaces.map(s=>s.minX)),maxX:Math.max(...spaces.map(s=>s.maxX)),minZ:Math.min(...spaces.map(s=>s.minZ)),maxZ:Math.max(...spaces.map(s=>s.maxZ))};
  const exhibits=catalog.map(item=>({...item,displayHeight:placementByExhibit.get(item.id)?.displayHeight??item.displayHeight??1.5,placement:placementByExhibit.get(item.id)??null}));
  return {name:config.name,spaces,byId,spawn,walls,doors,displays,props,rugs,obstacles,bounds,exhibits,placementByExhibit,spaceAt:(x,z)=>spaces.find(s=>contains(s,x,z))??null};
}
