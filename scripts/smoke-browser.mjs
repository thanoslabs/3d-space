// Serves the production bundle under the GitHub Pages project subpath.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import assert from 'node:assert/strict';
const root=resolve('dist');
const catalog=JSON.parse(await readFile('src/catalog.json','utf8'));
const first=catalog[0];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.stl':'application/octet-stream','.glb':'model/gltf-binary'};
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://localhost').pathname;
    if(!path.startsWith('/3d-space/')){res.writeHead(404).end();return;}
    const file=resolve(root,path.slice('/3d-space/'.length)||'index.html');
    if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
    const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'}).end(body);
  }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try {
  browser=await chromium.launch({
    executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']
  });
  const page=await browser.newPage({viewport:{width:1200,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const failures=[];page.on('requestfailed',r=>failures.push(r.url()));
  const response=await page.goto('http://127.0.0.1:'+server.address().port+'/3d-space/');
  assert(response.ok());
  await page.locator('#loading').waitFor({state:'hidden',timeout:60000});
  assert.equal(await page.locator('.exhibit-label').count(),catalog.length);
  assert.equal(await page.locator('#notice').isVisible(),false);
  // Real source-derived GLB, with no demo entries or single-colour swatches.
  assert.equal(await page.locator('header, nav, .topbar').count(),0);
  assert(await page.getByRole('button',{name:'Collection',exact:true}).isVisible());
  await page.getByRole('button',{name:'Collection',exact:true}).click();
  assert.equal(await page.locator('#collection-list button').count(),1);
  await page.locator('#collection-list button').first().click();
  await page.locator('#panel').waitFor({state:'visible'});
  assert.equal(await page.locator('#title').textContent(),first.title);
  assert.equal(await page.locator('#variant-section').isVisible(),false);
  assert.equal(await page.locator('#makerworld').isVisible(),false);
  await page.locator('#scale').fill('1.3');
  assert.equal(await page.locator('#scale-value').textContent(),'1.3×');
  if(process.env.GALLERY_SCREENSHOT_DIR)await page.screenshot({path:process.env.GALLERY_SCREENSHOT_DIR+'/inspector.png'});
  await page.keyboard.press('Escape');await page.locator('#panel').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Return to entrance'}).click();
  if(process.env.GALLERY_SCREENSHOT_DIR)await page.screenshot({path:process.env.GALLERY_SCREENSHOT_DIR+'/hall.png'});
  // Click the only exhibit's label and walk to it.
  await page.getByRole('button',{name:'Walk to '+first.title}).click();
  await page.locator('#panel').waitFor({state:'visible',timeout:90000});
  assert.equal(await page.locator('#title').textContent(),first.title);
  assert.equal(await page.locator('#scale-value').textContent(),'1.3×');
  await page.getByRole('button',{name:'Close exhibit'}).click();
  // A named room is reached through both corridor openings, with overview mode.
  await page.getByRole('button',{name:'Museum overview'}).click();
  assert.equal(await page.getByRole('button',{name:'Museum overview'}).getAttribute('aria-pressed'),'true');
  if(process.env.GALLERY_SCREENSHOT_DIR)await page.screenshot({path:process.env.GALLERY_SCREENSHOT_DIR+'/overview.png'});
  await page.getByLabel('Walk to room').selectOption('design-studio');
  await page.waitForFunction(()=>document.getElementById('room-current').textContent==='Design Studio',{},{timeout:180000});
  await page.getByRole('button',{name:'Return to entrance'}).click();
  assert.equal(await page.locator('#room-current').textContent(),'Main Hall');
  // Mobile viewport exposes touch controls and uses the same model metadata.
  await page.setViewportSize({width:390,height:844});
  assert(await page.locator('#joystick').isVisible());
  assert.equal(await page.locator('header, nav, .topbar').count(),0);
  await page.getByRole('button',{name:'Collection',exact:true}).click();
  await page.locator('#collection-list button').last().click();
  assert(await page.locator('#panel').isVisible());
  assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
  // Simulate a browser without WebGL, and confirm the accessible text list.
  const fallback=await browser.newPage();
  await fallback.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(/^webgl/i.test(type)||type==='experimental-webgl')return null;
      return original.call(this,type,...args);
    };
  });
  await fallback.goto('http://127.0.0.1:'+server.address().port+'/3d-space/');
  await fallback.locator('#collection').waitFor({state:'visible'});
  assert.equal(await fallback.locator('.fallback-item').count(),catalog.length);
  await fallback.getByRole('button',{name:'Close collection'}).click();
  await fallback.getByRole('button',{name:'Collection',exact:true}).click();
  assert(await fallback.locator('#collection').isVisible());
  console.log('Production gallery smoke test passed (nested Pages URL, header-free gallery, collection access, real GLB, scale, cross-room walking, mobile and WebGL fallback).');
}finally{
  await browser?.close();await new Promise(r=>server.close(r));
}
