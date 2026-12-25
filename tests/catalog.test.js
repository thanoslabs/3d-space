import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {ROOM} from '../src/navigation.js';
const catalog=JSON.parse(readFileSync(new URL('../src/catalog.json',import.meta.url),'utf8'));
const root=new URL('../',import.meta.url);
function makerworld(url){const u=new URL(url);return u.protocol==='https:'&&(u.hostname==='makerworld.com'||u.hostname.endsWith('.makerworld.com'));}
test('catalog has unique IDs, model files, positive scale and valid placements',()=>{
  const ids=new Set();
  for(const [i,item] of catalog.entries()){
    assert.match(item.id,/^[a-z0-9-]+$/);assert(!ids.has(item.id));ids.add(item.id);
    for(const key of ['title','description','category'])assert.equal(typeof item[key],'string');
    assert.match(item.source,/^models\/[\w./-]+$/);assert(!item.source.split('/').includes('..'));
    assert.match(item.preview,/^models\/[\w./-]+\/preview\.(stl|glb)$/);assert(!item.preview.split('/').includes('..'));
    for(const key of ['source','preview'])assert(existsSync(new URL(item[key],root)),item[key]);
    assert(item.displayHeight>0&&Number.isFinite(item.displayHeight));
    assert(item.rotation==null||item.rotation.length===3&&item.rotation.every(Number.isFinite));
    assert(item.position.length===2&&item.position.every(Number.isFinite));
    const [x,z]=item.position,half=i===0?1.55:1.155;
    assert(x-half>ROOM.minX&&x+half<ROOM.maxX&&z-half>ROOM.minZ&&z+half<ROOM.maxZ);
    for(const other of catalog.slice(0,i)){
      const [ox,oz]=other.position;
      assert(Math.abs(x-ox)>2.9||Math.abs(z-oz)>2.9,'Exhibit spacing');
    }
    if(item.makerworld)assert(makerworld(item.makerworld));
    for(const variant of item.variants??[]){
      assert(variant.name);assert.match(variant.color,/^#[0-9a-f]{6}$/i);
      if(variant.makerworld)assert(makerworld(variant.makerworld));
    }
    for(const profile of item.profiles??[]){assert(profile.name);assert(makerworld(profile.url));}
    if(item.demo){assert(!item.makerworld);assert(!item.profiles?.length);}
  }
});
test('demo STL previews contain real, non-empty triangle geometry',()=>{
  for(const item of catalog.filter(i=>i.demo&&i.preview.endsWith('.stl'))){
    const b=readFileSync(new URL(item.preview,root));const n=b.readUInt32LE(80);
    assert(n>0);assert.equal(b.length,84+n*50);
  }
});

test('demo GLB previews are binary glTF v2 with the declared length',()=>{
  for(const item of catalog.filter(i=>i.demo&&i.preview.endsWith('.glb'))){
    const b=readFileSync(new URL(item.preview,root));assert.equal(b.subarray(0,4).toString(),'glTF');
    assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
    const json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
    assert(json.meshes.length);assert(json.materials.length>1);
  }
});
