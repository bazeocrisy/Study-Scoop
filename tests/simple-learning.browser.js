// Focused learning (ported from the preview to production, 2026-11-30, old design kept).
// Regression coverage for focused navigation, answer preservation and reviewed meanings.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {ROOT,BASE,startServer,startBrowser} from './lib/harness.js';
import {vocabItems,rng} from '../js/lib/activities.js';
const arg=process.argv.indexOf('--site');
const root=arg<0?ROOT:path.resolve(process.argv[arg+1]);
const server=await startServer({root});const base=server.origin+BASE;const b=await startBrowser();
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const index=read('data/weeks.json'),reading=read('data/reading/index.json');
let passed=0,failed=0;const shots=process.env.SS_SIMPLE_SHOTS;
const check=async(name,fn)=>{try{await fn();passed++;console.log('ok '+name)}catch(e){failed++;console.log('FAIL '+name+'\n'+e.stack)}};
const click=async sel=>{await b.clickAt(sel)};
const go=async h=>{const hash=await b.js('return location.hash');if(hash===h){await b.load(base+h)}else await b.hash(h)};
await b.initScript('Object.defineProperty(window,"speechSynthesis",{value:undefined});');
try{
 await b.viewport(1440,1000,false);await b.load(base);
 await check('practice: Teach Me available before first try; chosen answer survives; helped answer is not independent',async()=>{
  await go('#vocab?week=2026-11-30&act=choice');
  const items=vocabItems(read('data/2026-11-30.json'),'choice',rng(1));
  const id=await b.js('return document.querySelector("form[data-item]").dataset.item');const item=items.find(i=>i.id===id);
  const right=item.options.find(o=>o.correct).text;
  const selector=await b.js(`return [...document.querySelectorAll('form label')].find(l=>l.textContent.trim()===${JSON.stringify(right)}).querySelector('input').getAttribute('value')`);
  await click('form input[value="'+selector+'"]');await click('[data-act="help"]');
  assert.equal(await b.js('return document.querySelector("form input:checked")?.getAttribute("value")'),selector);
  assert.equal(await b.js('return document.querySelector("form[data-item]").dataset.item'),id);
  assert.match(await b.js('return document.querySelector(".help-panel").textContent'),/step 1/);
  await click('button[type="submit"]');
  assert.equal(await b.js('return document.querySelector("form").dataset.state'),'correct');
  // A fresh visit to another question preserves the original help history in this run.
  await click('[data-act="next"]');await click('[data-act="back"]');
  assert.match(await b.js('return document.querySelector("form").textContent'),/Yes/);
  await click('[data-act="next"]');
  for(let k=1;k<items.length;k++){
   const currentId=await b.js('return document.querySelector("form[data-item]").dataset.item');
   const answer=items.find(it=>it.id===currentId).options.find(o=>o.correct).text;
   const value=await b.js(`return [...document.querySelectorAll('form label')].find(l=>l.textContent.trim()===${JSON.stringify(answer)}).querySelector('input').getAttribute('value')`);
   await click('form input[value="'+value+'"]');await click('button[type="submit"]');await click('[data-act="next"]');
  }
  assert.match(await b.js('return document.querySelector(".summary-score").textContent'),/11 out of 12/);
 });
 await check('mode switches retain the selected week; scored spelling test has no teaching controls',async()=>{
  await click('.activity-modes a');await b.waitFor('document.querySelector(".study-one")');
  // The selected week (Nov 30) is kept: named in the address, or left out because it is now the current week.
  const hash=await b.js('return location.hash');
  assert.ok(/week=2026-11-30/.test(hash)||!/week=/.test(hash),hash);
  assert.match(await b.js('return document.getElementById("weekLabel").textContent'),/Nov 30/);
  assert.equal(await b.js('return document.querySelectorAll(".activity-modes").length'),1);
  assert.deepEqual(await b.js('return [...document.querySelectorAll(".activity-modes a")].map(a=>a.textContent.trim())'),['Study','Practice','Test']);
  assert.equal(await b.js('return document.querySelector(".activity-modes [aria-current]").textContent.trim()'),'Study');
  assert.ok(await b.js('return !!document.querySelector(".study-one .syllables")'),'study cards show syllables');
  await go('#tests?week=2026-11-30&test=spelling');
  await b.waitFor('document.querySelector("form[data-item]")');
  assert.equal(await b.js('return document.querySelectorAll("[data-act=help],.syllables,.study-one,.help-panel,.activity-modes").length'),0);
  await go('#tests?week=2026-11-30&test=vocab');await b.waitFor('document.querySelector("form[data-item]")');
  assert.equal(await b.js('return document.querySelectorAll("[data-act=help],.syllables,.study-one,.help-panel,.activity-modes").length'),0);
 });
 for(const entry of reading.stories)await check(`${entry.id}: one question at a time; passage and tools remain accessible`,async()=>{
  await go('#reading?act='+entry.id);await click('.rd-flowbar > [data-step="quiz"]');
  const story=read('data/reading/'+entry.id+'.json');const qs=story.questions.filter(q=>q.type!=='listen');
  for(let k=0;k<qs.length;k++){
   assert.equal(await b.js('return document.querySelectorAll(".rd-qs > .rd-q").length'),1);
   assert.equal(await b.js('return document.querySelector(".reading-counter").textContent'),`Question ${k+1} of ${qs.length}`);
   assert.ok(await b.js('return document.querySelector(".reading-passage .rd-text").textContent.length>100'));
   await click('[data-act="question-next"]');
  }
  assert.match(await b.js('return document.querySelector("#rd-h").textContent'),/All done|How did|Keep going/);
 });
 await check('reading: an unchecked draft survives Next/Previous, help, passage and mode changes',async()=>{
  await go('#reading?act=stuckkite');await click('.rd-flowbar > [data-step="quiz"]');
  await click('#in-q2');await b.type('fast');
  await click('.reading-help summary');assert.equal(await b.js('return document.querySelector("#in-q2").value'),'fast');
  await click('[data-act="question-next"]');await click('[data-act="question-prev"]');
  assert.equal(await b.js('return document.querySelector("#in-q2").value'),'fast');
  await click('.rd-flowbar > [data-step="along"]');await click('.rd-flowbar > [data-step="quiz"]');
  assert.equal(await b.js('return document.querySelector("#in-q2").value'),'fast');
  await click('[data-act="check-blank"]');assert.ok(await b.js('return document.querySelector("#in-q2").disabled'));
 });
 await check('reading story map: one part at a time and every existing element retained',async()=>{
  await click('.rd-flowbar details summary');await click('[data-step="map"]');
  for(let k=0;k<6;k++){assert.equal(await b.js('return document.querySelectorAll(".rd-map > li").length'),1);await click('[data-act="question-next"]')}
  assert.equal(await b.js('return document.querySelector("#rd-h").textContent'),'Questions');
 });
 await check('route change clears prior feedback for assistive technology',async()=>{
  await go('#vocab?week=2026-11-30&act=truefalse');await click('[data-act="help"]');await go('#week');
  assert.equal(await b.js('return document.querySelector("#live").textContent'),'');
 });
 for(const width of [360,375,768,1024,1440])await check(`${width}px: study, practice, reading question fit`,async()=>{
  await b.viewport(width,width<500?812:1000,width<1024);
  for(const h of ['#week','#spelling?act=cards','#vocab?week=2026-11-30&act=choice','#vocab?week=2026-11-30&act=words','#reading?act=stuckkite']){
   await go(h);if(h.startsWith('#reading'))await click('.rd-flowbar > [data-step="quiz"]');
   const dimensions=await b.js('return [innerWidth,document.documentElement.scrollWidth]');assert.ok(dimensions[1]<=dimensions[0]+1,JSON.stringify({h,dimensions}));
  }
 });
 await check('old production design kept: classic home page, no redesign hero or subject launch cards',async()=>{
  await go('#week');
  assert.equal(await b.js('return document.querySelectorAll(".subject-launch,.simple-home,.hero,img[src*=hero-]").length'),0);
  assert.equal(await b.js('return [...document.styleSheets].some(s=>/simple-learning|redesign/.test(s.href||""))'),false);
 });
 await check('printing: activity mode buttons hidden; Vocabulary Learn My Words prints every word on white paper',async()=>{
  await go('#vocab?week=2026-11-30&act=choice');await b.media('print');
  assert.equal(await b.js('return getComputedStyle(document.querySelector(".activity-modes")).display'),'none');
  await go('#vocab?week=2026-11-30&act=words');
  assert.equal(await b.js('return getComputedStyle(document.body).backgroundColor'),'rgb(255, 255, 255)');
  assert.equal(await b.js('return document.querySelectorAll(".study-cards .study-card").length'),read('data/2026-11-30.json').vocab.words.length);
  await b.media('');
 });
 await check('no browser runtime errors or missing referenced files',async()=>{assert.deepEqual(b.errors,[]);assert.deepEqual(server.missing,[])});
}finally{b.close();server.close()}
console.log(`${passed} passed, ${failed} failed`);if(failed)process.exitCode=1;
