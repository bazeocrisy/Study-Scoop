// Opt-in offline release gate. Uses a fresh synthetic browser profile and the normal GitHub Pages path.
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, BASE, startServer, startBrowser } from './lib/harness.js';
const arg = process.argv.indexOf('--site');
const server = await startServer({root: arg < 0 ? ROOT : path.resolve(process.argv[arg+1])});
const b = await startBrowser();
const entry = server.origin + BASE + 'games/math-arcade.html';
let checks=0;
const check=(v,label)=>{assert.ok(v,label);checks++;};
try {
  await b.send('Page.navigate',{url:entry+'#/help'});
  await b.waitFor('document.body?.dataset.ready',15000);
  check(await b.js('return !!document.querySelector("link[rel=manifest]")'),'manifest linked');
  check(await b.js('return (await navigator.serviceWorker.getRegistrations()).length === 0'),'no worker before opt-in');
  await b.js('Array.from(document.querySelectorAll("button")).find(x=>x.textContent==="Prepare offline play").click()');
  await b.waitFor('[...document.querySelectorAll("[role=status]")].some(x=>/Offline (copy )?is ready/.test(x.textContent))',100000);
  await b.waitFor('navigator.serviceWorker.controller!==null',20000);
  check(await b.js('const k=await caches.keys(); return k.filter(x=>x.startsWith("mathquest-offline-")).length===1;'),'one versioned cache');
  check(await b.js('const k=await caches.keys();const c=await caches.open(k.find(x=>x.startsWith("mathquest-offline-")));const a=await c.keys();return a.length>20&&a.every(r=>r.url.startsWith(location.origin));'),'same-origin runtime only');
  await b.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await b.send('Page.reload',{ignoreCache:false});
  await b.waitFor('document.body?.dataset.ready && document.querySelector("h1")?.textContent==="Help & install"',15000);
  check(true,'offline reload');
  for(const game of ['derby','galaxy','racers','hoops']) {
    await b.js('location.hash='+JSON.stringify('#/play/'+game));
    await b.waitFor('window.__arcadePlay && ["intro","asking"].includes(__arcadePlay.state().phase)',15000);
    await b.js('document.querySelector(".intro-card .btn-go")?.click()');
    await b.waitFor('__arcadePlay.state().phase==="asking"',15000);
    const fact=await b.js('return __arcadePlay.state().fact;');
    check(!!fact,game+' offline question');
    const [x,y]=fact.split('x').map(Number);
    await b.js('for(const d of '+JSON.stringify(String(x*y))+')document.querySelector(\'.pad [data-k="\'+d+\'"]\').click();document.querySelector(\'.pad [data-k="go"]\').click()');
    await b.waitFor('__arcadePlay.state().answered===1',15000);
    check(true,game+' offline answer');
    await b.js('location.hash="#/"');
    await b.waitFor('document.querySelector(".home")',15000);
  }
  check(await b.js('return !!localStorage.getItem("studyscoop-math-arcade-v1")'),'local data saved offline');
  console.log('MathQuest offline:',checks,'checks passed');
} finally { b.close(); server.close(); }
