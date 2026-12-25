import test from 'node:test';
import assert from 'node:assert/strict';
import {walkable,nearestWalkable,route} from '../src/navigation.js';
const obstacles=[{x:0,z:0,hx:1.5,hz:1.5}];
test('walking is bounded by floor and plinth',()=>{
  assert(walkable(4,4,obstacles));assert(!walkable(0,0,obstacles));assert(!walkable(9,0,obstacles));
});
test('blocked destination resolves to a nearby walkable point',()=>{
  const p=nearestWalkable({x:0,z:0},obstacles);assert(walkable(p.x,p.z,obstacles));
});
test('route detours around an obstruction',()=>{
  const start={x:-4,z:0},end={x:4,z:0};
  const path=route(start,end,obstacles);assert(path.length>2);assert.deepEqual(path.at(-1),end);
  let prev=start;
  for(const p of path){
    for(let a=0;a<=1;a+=.1)assert(walkable(prev.x+(p.x-prev.x)*a,prev.z+(p.z-prev.z)*a,obstacles));
    prev=p;
  }
});
