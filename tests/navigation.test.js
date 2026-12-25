import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileLayout} from '../src/layout.js';
import {createNavigation} from '../src/navigation.js';
const config=JSON.parse(readFileSync(new URL('../src/layout.json',import.meta.url),'utf8'));
const catalog=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'));
const plan=compileLayout(config,catalog),nav=createNavigation(plan);
test('floor and wall collision is consistent across room boundaries',()=>{
  assert(nav.walkable(3,4));assert(!nav.walkable(0,-.8));assert(!nav.walkable(10,4));assert(!nav.walkable(9,3));
  assert(nav.walkable(9,0));assert(nav.walkable(14,0));assert(!nav.walkable(14,1.8));
  assert(!nav.segmentClear({x:8,z:3},{x:9.5,z:1}));
});
test('a route through the corridor reaches the studio and every display',()=>{
  const route=nav.routeToSpace(plan.spawn,plan.byId.get('design-studio'));
  assert(route.length>0);assert.equal(plan.spaceAt(route.at(-1).x,route.at(-1).z).id,'design-studio');
  for(const points of [route,...plan.displays.map(d=>nav.routeToDisplay(plan.spawn,d))]){
    assert(points.length>0);let prev=plan.spawn;
    for(const point of points){assert(nav.segmentClear(prev,point));prev=point;}
  }
});
test('fixture dimensions and rotation are configurable; catalog can be unplaced',()=>{
  const copy=structuredClone(config);const display=copy.spaces[2].displays[1];
  display.size=[1.4,2];display.rotation=90;delete copy.spaces[0].displays[0].exhibit;
  const p=compileLayout(copy,catalog),d=p.displays.find(d=>d.id===display.id);
  assert.equal(p.exhibits[0].placement,null);assert.equal(d.hx,1);assert.equal(d.hz,.7);
});
test('reject invalid layouts instead of generating impossible routes',()=>{
  const cases=[
    [c=>c.spaces[2].center=[10,0],/overlaps/],
    [c=>c.connections[0].width=5,/doorway does not fit/],
    [c=>c.connections.pop(),/disconnected/],
    [c=>c.spaces[0].displays[1].exhibit=catalog[0].id,/placed more than once/],
    [c=>c.spaces[0].displays[1].exhibit='unknown',/unknown exhibit/],
    [c=>c.spawn.position=[0,-.8],/spawn is blocked/]
  ];
  for(const [mutate,pattern] of cases){const c=structuredClone(config);mutate(c);assert.throws(()=>compileLayout(c,catalog),pattern);}
});
