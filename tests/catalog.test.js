import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {compileLayout} from '../src/layout.js';
const root=new URL('../',import.meta.url);
const readJSON=file=>JSON.parse(readFileSync(new URL(file,root),'utf8'));
const catalog=readJSON('src/catalog.json'),layout=readJSON('src/layout.json');
function makerworld(url){const u=new URL(url);return u.protocol==='https:'&&(u.hostname==='makerworld.com'||u.hostname.endsWith('.makerworld.com'));}
test('catalog has unique designs and actual source files (not demo meshes)',()=>{
  const ids=new Set();
  for(const item of catalog){
    assert.match(item.id,/^[a-z0-9-]+$/);assert(!ids.has(item.id));ids.add(item.id);
    for(const key of ['title','description','category'])assert.equal(typeof item[key],'string');
    assert.match(item.source,/^models\/[\w./-]+$/);assert.match(item.preview,/^models\/[\w./-]+\/preview\.(stl|glb)$/);
    for(const key of ['source','preview']){assert(!item[key].split('/').includes('..'));assert(existsSync(new URL(item[key],root)),item[key]);}
    assert(item.displayHeight>0&&Number.isFinite(item.displayHeight));assert(!item.demo);
    if(item.makerworld)assert(makerworld(item.makerworld));
    for(const variant of item.variants??[]){assert(variant.name);assert.match(variant.color,/^#[0-9a-f]{6}$/i);if(variant.makerworld)assert(makerworld(variant.makerworld));}
    for(const profile of item.profiles??[]){assert(profile.name);assert(makerworld(profile.url));}
  }
});
test('Puffer Snoopy is the centerpiece; all other displays are empty',()=>{
  const plan=compileLayout(layout,catalog);
  assert.equal(catalog.length,1);assert.equal(plan.placementByExhibit.get('puffer-snoopy').id,'main-feature');
  assert.equal(plan.displays.filter(d=>d.exhibit).length,1);
  assert.equal(plan.displays.filter(d=>!d.exhibit).length,6);
});
test('Puffer Snoopy preview is an 11-component multicolour GLB, with source and update archive retained',()=>{
  const item=catalog.find(i=>i.id==='puffer-snoopy');
  const b=readFileSync(new URL(item.preview,root));
  assert.equal(b.subarray(0,4).toString(),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
  const json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
  assert.equal(json.meshes.length,11);assert.equal(json.materials.length,4);assert(b.length<2e6);
  for(const file of ['base-v1.3.3mf','v1.4-foot-update.zip']){
    const zip=readFileSync(new URL('models/puffer-snoopy/source/'+file,root));assert.equal(zip.subarray(0,2).toString(),'PK');
  }
  const pegs=readFileSync(new URL('models/puffer-snoopy/source/alignment-pegs.stl',root));assert.equal(pegs.length,84+pegs.readUInt32LE(80)*50);
});
