// Pure navigation helpers shared between game input and unit tests.
export const ROOM = { minX:-8.25,maxX:8.25,minZ:-7.1,maxZ:7.1 };
export function walkable(x,z,obstacles,radius=.29) {
  return x>=ROOM.minX+radius && x<=ROOM.maxX-radius &&
    z>=ROOM.minZ+radius && z<=ROOM.maxZ-radius &&
    !obstacles.some(o=>Math.abs(x-o.x)<o.hx+radius && Math.abs(z-o.z)<o.hz+radius);
}
export function nearestWalkable(target, obstacles, radius=.29) {
  if(walkable(target.x,target.z,obstacles,radius)) return target;
  let best=null, distance=Infinity;
  for(let x=ROOM.minX+.35;x<ROOM.maxX-.3;x+=.25) for(let z=ROOM.minZ+.35;z<ROOM.maxZ-.3;z+=.25) {
    if(!walkable(x,z,obstacles,radius)) continue;
    const d=(x-target.x)**2+(z-target.z)**2;
    if(d<distance){best={x,z};distance=d;}
  }
  return best;
}
export function segmentClear(start,end,obstacles,radius=.29){
  const steps=Math.max(1,Math.ceil(Math.hypot(end.x-start.x,end.z-start.z)/.08));
  for(let i=0;i<=steps;i++){
    const a=i/steps;if(!walkable(start.x+(end.x-start.x)*a,start.z+(end.z-start.z)*a,obstacles,radius))return false;
  }
  return true;
}
export function route(start, target, obstacles) {
  const finish=nearestWalkable(target,obstacles,.38);
  if(!finish)return [];
  if(segmentClear(start,finish,obstacles))return [finish];
  const step=.44;
  const key=(x,z)=>x+','+z;
  const pos=(x,z)=>({x:ROOM.minX+x*step,z:ROOM.minZ+z*step});
  const nodes=[];
  for(let i=0;i<=Math.ceil((ROOM.maxX-ROOM.minX)/step);i++) for(let j=0;j<=Math.ceil((ROOM.maxZ-ROOM.minZ)/step);j++){
    const p=pos(i,j);if(walkable(p.x,p.z,obstacles,.38))nodes.push({i,j,...p});
  }
  const nearest=p=>[...nodes].sort((a,b)=>(a.x-p.x)**2+(a.z-p.z)**2-(b.x-p.x)**2-(b.z-p.z)**2).find(n=>segmentClear(p,n,obstacles));
  const s=nearest(start),e=nearest(finish);if(!s||!e)return [];
  const map=new Map(nodes.map(n=>[key(n.i,n.j),n]));
  const open=[s], prev=new Map(), g=new Map([[key(s.i,s.j),0]]);
  const h=n=>Math.hypot(n.i-e.i,n.j-e.j);
  while(open.length){
    open.sort((a,b)=>g.get(key(a.i,a.j))+h(a)-g.get(key(b.i,b.j))-h(b));
    const n=open.shift(),nk=key(n.i,n.j);
    if(n.i===e.i&&n.j===e.j){
      const result=[];let cur=n;
      while(key(cur.i,cur.j)!==key(s.i,s.j)){
        result.unshift({x:cur.x,z:cur.z});cur=prev.get(key(cur.i,cur.j));
      }
      return [{x:s.x,z:s.z},...result,finish];
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
      const k=key(n.i+dx,n.j+dz),next=map.get(k);if(!next)continue;
      if(dx&&dz&&(!map.has(key(n.i+dx,n.j))||!map.has(key(n.i,n.j+dz))))continue;
      const ng=g.get(nk)+Math.hypot(dx,dz);
      if(ng>=(g.get(k)??Infinity))continue;
      g.set(k,ng);prev.set(k,n);if(!open.includes(next))open.push(next);
    }
  }
  return [];
}
