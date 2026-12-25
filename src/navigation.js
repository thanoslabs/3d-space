// Grid navigation compiled from the floor-plan geometry, never from hard-coded
// room boundaries. Cached nodes/connections are reused by the visitor and pet.
const STEP=.4;
const key=(i,j)=>i+','+j;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const candidates=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
class Heap{
  data=[];
  push(item){const a=this.data;let i=a.length;a.push(item);while(i>0){const p=(i-1)>>1;if(a[p].f<=item.f)break;a[i]=a[p];i=p;}a[i]=item;}
  pop(){const a=this.data,first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let c=i*2+1;if(c+1<a.length&&a[c+1].f<a[c].f)c++;if(a[c].f>=last.f)break;a[i]=a[c];i=c;}a[i]=last;}return first;}
}
export function createNavigation(plan){
  const cache=new Map(),contains=(x,z)=>!!plan.spaceAt(x,z);
  function walkable(x,z,radius=.29){
    if(!Number.isFinite(x)||!Number.isFinite(z)||radius<0)return false;
    // Footprint must remain within the union of floor blocks, including seams.
    for(const dx of [-radius,0,radius])for(const dz of [-radius,0,radius])if(!contains(x+dx,z+dz))return false;
    return !plan.obstacles.some(o=>Math.abs(x-o.x)<o.hx+radius&&Math.abs(z-o.z)<o.hz+radius);
  }
  function segmentClear(start,end,radius=.29){
    const steps=Math.max(1,Math.ceil(distance(start,end)/.075));
    for(let i=0;i<=steps;i++){const a=i/steps;if(!walkable(start.x+(end.x-start.x)*a,start.z+(end.z-start.z)*a,radius))return false;}
    return true;
  }
  function grid(radius){
    const clearance=radius+.10,k=radius.toFixed(3);
    if(cache.has(k))return cache.get(k);
    const map=new Map();
    // Iterate actual floor areas instead of a massive enclosing empty rectangle.
    for(const s of plan.spaces){
      for(let i=Math.ceil(s.minX/STEP);i<=Math.floor(s.maxX/STEP);i++)for(let j=Math.ceil(s.minZ/STEP);j<=Math.floor(s.maxZ/STEP);j++){
        const x=i*STEP,z=j*STEP,id=key(i,j);
        if(!map.has(id)&&walkable(x,z,clearance))map.set(id,{i,j,x,z,id});
      }
    }
    cache.set(k,map);return map;
  }
  function nearestWalkable(target,radius=.29,maxDistance=5){
    if(walkable(target.x,target.z,radius+.10))return {x:target.x,z:target.z};
    let best=null,bestD=maxDistance;
    for(const node of grid(radius).values()){
      const d=distance(node,target);
      if(d<bestD){best=node;bestD=d;}
    }
    return best?{x:best.x,z:best.z}:null;
  }
  function adjacent(point,map,radius){
    const i=Math.round(point.x/STEP),j=Math.round(point.z/STEP),near=[];
    for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++){const n=map.get(key(i+dx,j+dz));if(n)near.push(n);}
    near.sort((a,b)=>distance(a,point)-distance(b,point));
    return near.filter(n=>segmentClear(point,n,radius));
  }
  function route(start,target,radius=.29){
    if(!walkable(start.x,start.z,radius))return [];
    const finish=nearestWalkable(target,radius);
    if(!finish)return [];
    if(segmentClear(start,finish,radius))return [finish];
    const map=grid(radius),starts=adjacent(start,map,radius),ends=adjacent(finish,map,radius);
    if(!starts.length||!ends.length)return [];
    const endIds=new Set(ends.map(n=>n.id)),open=new Heap(),g=new Map(),prev=new Map();
    for(const node of starts){const cost=distance(start,node);g.set(node.id,cost);open.push({node,g:cost,f:cost+distance(node,finish)});}
    while(open.data.length){
      const cur=open.pop(),n=cur.node;
      if(cur.g>g.get(n.id)+1e-9)continue;
      if(endIds.has(n.id)){
        const chain=[finish];let at=n;
        while(at){chain.unshift({x:at.x,z:at.z});at=prev.get(at.id);}
        // Smooth only along collision-safe line segments, keeping clearance.
        const smooth=[];let p=start,i=0;
        while(i<chain.length){
          let j=chain.length-1;
          while(j>i&&!segmentClear(p,chain[j],radius+.03))j--;
          smooth.push(chain[j]);p=chain[j];i=j+1;
        }
        return smooth;
      }
      if(!n.neighbors){
        n.neighbors=[];
        for(const [di,dj] of candidates){
          const next=map.get(key(n.i+di,n.j+dj));
          if(!next||di&&dj&&(!map.has(key(n.i+di,n.j))||!map.has(key(n.i,n.j+dj))))continue;
          if(segmentClear(n,next,radius+.10))n.neighbors.push(next);
        }
      }
      for(const next of n.neighbors){
        const cost=cur.g+distance(n,next);
        if(cost>=(g.get(next.id)??Infinity))continue;
        g.set(next.id,cost);prev.set(next.id,n);open.push({node:next,g:cost,f:cost+distance(next,finish)});
      }
    }
    return [];
  }
  // Route to an accessible face of a rectangular fixture, not its centre.
  function routeToDisplay(start,display,radius=.29){
    const pad=radius+.48,cx=display.x,cz=display.z,hx=display.hx,hz=display.hz;
    const points=[];
    for(const t of [-.65,0,.65]){
      points.push({x:cx+t*hx,z:cz-hz-pad},{x:cx+t*hx,z:cz+hz+pad},{x:cx-hx-pad,z:cz+t*hz},{x:cx+hx+pad,z:cz+t*hz});
    }
    points.sort((a,b)=>distance(a,start)-distance(b,start));
    for(const point of points){
      if(plan.spaceAt(point.x,point.z)?.id!==display.space||!walkable(point.x,point.z,radius+.10))continue;
      const result=route(start,point,radius);if(result.length)return result;
    }
    return [];
  }
  function routeToSpace(start,space,radius=.29){
    const [x,z]=space.center;
    // A centre may contain a large exhibit. Find a nearby point within this
    // specific space rather than silently snapping to another room.
    const points=[{x,z},...grid(radius).values()].filter(p=>plan.spaceAt(p.x,p.z)?.id===space.id&&walkable(p.x,p.z,radius+.10));
    points.sort((a,b)=>distance(a,{x,z})-distance(b,{x,z}));
    for(const point of points.slice(0,25)){const result=route(start,point,radius);if(result.length)return result;}
    return [];
  }
  return {walkable,segmentClear,nearestWalkable,route,routeToDisplay,routeToSpace};
}
