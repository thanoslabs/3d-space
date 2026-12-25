import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
const assets=import.meta.glob('../models/**/preview.{stl,glb}',{eager:true,query:'?url',import:'default'});
const gltf=new GLTFLoader(),stl=new STLLoader();
export async function loadExhibit(exhibit){
  const url=assets['../'+exhibit.preview];
  if(!url)throw new Error('Missing model preview: '+exhibit.preview);
  let object;
  if(exhibit.preview.endsWith('.stl')){
    let geometry=await stl.loadAsync(url);
    if(exhibit.smooth){geometry.deleteAttribute('normal');const merged=mergeVertices(geometry);geometry.dispose();geometry=merged;geometry.computeVertexNormals();}
    object=new T.Mesh(geometry,new T.MeshStandardMaterial({color:exhibit.color??'#ded4c1',roughness:.66,metalness:.02}));
  }else if(exhibit.preview.endsWith('.glb')){
    object=(await gltf.loadAsync(url)).scene;
  }else throw new Error('Unsupported preview format');
  const oriented=new T.Group();oriented.add(object);
  object.rotation.set(...(exhibit.rotation??[0,0,0]));
  oriented.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(oriented);
  const size=bounds.getSize(new T.Vector3()), center=bounds.getCenter(new T.Vector3());
  if(!Number.isFinite(size.y)||size.y<=0)throw new Error('Model has no height');
  const normal=new T.Group();
  oriented.position.set(-center.x,-bounds.min.y,-center.z);
  normal.add(oriented);normal.scale.setScalar(exhibit.displayHeight/size.y);
  normal.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  return normal;
}
export function cloneModel(model){
  const clone=model.clone(true);
  clone.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();});
  return clone;
}
export function tintModel(model,color){
  model.traverse(o=>{
    if(o.isMesh){for(const mat of [].concat(o.material)) if(mat.color)mat.color.set(color);}
  });
}
export function releaseClone(model){model?.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))m.dispose();});}
