// Original, illustrative geometry only. These are not validated print projects.
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../models/demo/', import.meta.url);
const exporter = new STLExporter();
async function save(id, geometry) {
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry);
  mesh.updateMatrixWorld(true);
  const data = exporter.parse(mesh, { binary: true });
  const dir = new URL(id+'/', root);
  await mkdir(dir, {recursive:true});
  await writeFile(fileURLToPath(new URL('preview.stl',dir)), Buffer.from(data.buffer));
  geometry.dispose();
}
await save('orbit-knot', new T.TorusKnotGeometry(.8,.24,128,20,2,3).rotateY(.32));
const points = [new T.Vector2(0,0), new T.Vector2(.65,0)];
for(let i=0;i<=40;i++) {
  const y=.08+i*.045, r=.7+.10*Math.sin(i*Math.PI/2)+.16*Math.sin(i*Math.PI/40);
  points.push(new T.Vector2(r,y));
}
points.push(new T.Vector2(.57,1.88),new T.Vector2(.57,.16),new T.Vector2(0,.16));
await save('ripple-vessel',new T.LatheGeometry(points,48));
// Node's Blob supports arrayBuffer; GLTFExporter uses browser FileReader callbacks.
globalThis.FileReader=class {
  readAsArrayBuffer(blob){blob.arrayBuffer().then(value=>{this.result=value;this.onloadend?.();});}
  readAsDataURL(blob){blob.arrayBuffer().then(value=>{this.result='data:'+blob.type+';base64,'+Buffer.from(value).toString('base64');this.onloadend?.();});}
};
const mountain=new T.Group();
const slate=new T.MeshStandardMaterial({color:'#64799f',roughness:.8});
const snow=new T.MeshStandardMaterial({color:'#f2e8df',roughness:.8});
const base=new T.Mesh(new T.CylinderGeometry(1.12,1.18,.23,6),new T.MeshStandardMaterial({color:'#424e69',roughness:.85}));
base.position.y=.115;mountain.add(base);
for(const [x,z,h,r,rot] of [[-.35,.02,1.8,.76,.13],[.48,.18,1.32,.63,.38],[.32,-.46,1.45,.51,.5]]){
  const plinth=.23,split=h*.59;
  const lower=new T.Mesh(new T.CylinderGeometry(r*(1-.59),r,split,5,1),slate);
  lower.position.set(x,plinth+split/2,z);lower.rotation.y=rot;mountain.add(lower);
  const peak=new T.Mesh(new T.ConeGeometry(r*(1-.59),h-split,5,1),snow);
  peak.position.set(x,plinth+split+(h-split)/2,z);peak.rotation.y=rot;mountain.add(peak);
}
const glb=await new GLTFExporter().parseAsync(mountain,{binary:true});
const alpine=new URL('alpine-study/',root);await mkdir(alpine,{recursive:true});
await writeFile(new URL('preview.glb',alpine),Buffer.from(glb));

await save('woven-ring',new T.TorusGeometry(.82,.30,12,28).rotateY(.25));
await save('facet',new T.IcosahedronGeometry(1,0).rotateZ(.25));
