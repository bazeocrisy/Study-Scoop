// Four received classroom pages: content, feedback, fluency, gallery and Letter print.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {ROOT,BASE,startBrowser,startServer} from './lib/harness.js';
const arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]};
const server=arg('--url')?null:await startServer({root:arg('--site')?path.resolve(arg('--site')):ROOT});
const base=arg('--url')||server.origin+BASE;
const b=await startBrowser();let checks=0;
const expect=(v,m)=>{assert.ok(v,m);checks++};
const text=()=>b.js('return document.getElementById("app").innerText;');
const visible=s=>b.js(`return [...document.querySelectorAll(${JSON.stringify(s)})].filter(el=>el.getClientRects().length).length;`);
async function click(s){const before=await b.js('return document.getElementById("app").dataset.rendered;');await b.clickAt(s);await b.waitFor(`document.getElementById('app').dataset.rendered !== ${JSON.stringify(before)}`);}
async function route(act=''){await b.load(base+'#homework?week=2026-12-07'+(act?'&act='+act:''));}
async function fill(s,v){await b.js(`const el=document.querySelector(${JSON.stringify(s)});el.value=${JSON.stringify(String(v))};el.dispatchEvent(new Event('input',{bubbles:true}));`);}
const packet=JSON.parse(fs.readFileSync(new URL('../data/homework/2026-12-07.json',import.meta.url)));
const week=JSON.parse(fs.readFileSync(new URL('../data/2026-12-07.json',import.meta.url)));
try{
 await b.load(base);
 expect(await b.js('return document.querySelector("#weekSelect").value==="2026-12-07";'),'default week activated');
 for(const width of [360,390,768,1024,1366,1920]){
  await b.viewport(width,900);await route();
  expect(await visible('.hw-activity-grid a')===4,`${width}: four assignment links`);
  expect((await text()).includes('No reading log sheet has been supplied.'),'reading log remains pending');
  expect(await b.js('return document.documentElement.scrollWidth<=document.documentElement.clientWidth;'),`${width}: menu fits`);
  for(const act of ['fives','twelves','fluency','comprehension']){
   await route(act);expect(await visible('.packet-page')===1,`${act} opens`);
   expect(await b.js('return document.documentElement.scrollWidth<=document.documentElement.clientWidth;'),`${width}: ${act} fits`);
   if(act==='fluency'){
    expect(await visible('[data-fluency]')===6,'only six recording fields');
    expect(await visible('.passage-lines li')===16,'all source lines visible');
    expect(await b.js('return [...document.querySelectorAll(".pl-count")].map(x=>Number(x.textContent)).join(",");')==='12,23,34,44,55,66,79,92,107,119,129,139,151,163,175,182','source running counts');
   }else expect(await visible('.problem:not(.hw-offscreen)')===1,'one question at a time');
   if(process.env.SS_SHOTS&&[390,1366].includes(width))await b.shot(path.join(process.env.SS_SHOTS,`${act}-${width}.png`));
  }
 }
 // Exercise all60 keys through actual forms, including zero and repeated facts.
 for(const pg of packet.pages.slice(0,2)){
  await route(pg.id);
  for(const [i,problem] of pg.problems.entries()){
   const it=problem.items[0],form=`form[data-item="${it.id}"]`;
   if(i===0){
    await fill(form+' [name=answer]',99);await click(form+' button[type=submit]');
    expect((await text()).includes('Use multiplication to check your answer'),'wrong answer has specific feedback');
    await click(form+' [data-act=help]');expect((await text()).includes('Help: step 1'),'progressive hint');
   }
   await fill(form+' [name=answer]',it.answer);await click(form+' button[type=submit]');
   expect(await visible(form+' .feedback.ok')===1,`${it.id}: correct key`);
   expect((await text()).includes(it.explain),`${it.id}: correct feedback explains why`);
   if(i<29)await click('[data-hw-nav="1"]');
  }
  expect((await text()).includes('29 of 30 right on the first try'),'wrong/help history preserved');
 }
 await route('fluency');await b.clickAt('[data-reading-timer=start]');
 await b.waitFor('document.querySelector("[data-timer-display]").textContent==="0:59"');
 expect(true,'timer counts down');
 await b.js('window.Date.now=((now)=>()=>now()+60000)(Date.now.bind(Date));');
 await b.waitFor('document.querySelector("[data-timer-status]").textContent==="Time is up."');
 await b.clickAt('[data-reading-timer=reset]');expect((await text()).includes('1:00'),'timer resets');
 for(let n=1;n<=3;n++){await fill(`[data-fluency=right${n}]`,175);await fill(`[data-fluency=errors${n}]`,3);}
 expect((await text()).includes('3 of 3 reading attempts recorded'),'three valid records');
 await b.hash('#homework');await b.hash('#homework?act=fluency');
 expect((await text()).includes('3 of 3 reading attempts recorded'),'records retained during in-page navigation');
 await route('fluency');expect((await text()).includes('0 of 3 reading attempts recorded'),'refresh clears unsaved records');
 await route('comprehension');
 expect(await visible('a[href*="act=fluency"]')===1,'read-passage route available');
 for(let i=0;i<2;i++){
  const it=packet.pages[3].problems[i].items[0],form=`form[data-item="${it.id}"]`;
  await fill('#'+it.id+'-text','Nervous.');await click(form+' button[type=submit]');
  expect((await text()).includes('Write a little more'),'short response gets sentence guidance');
  await fill('#'+it.id+'-text',it.example);await click(form+' button[type=submit]');
  expect(await visible(form+' .feedback.compare')===1,'response compared, not semantically graded');
  expect(await visible(form+' .feedback.ok')===0,'no automatic right-answer badge');
  if(i===0)await click('[data-hw-nav="1"]');
 }
 await route('packet');expect(await visible('.packet-page')===4,'whole packet opens');
 expect(await visible('form[data-item]')===62,'whole packet has62 exact questions');
 // Gallery, actual image downloads/full size, and exactly four printable Letter sheets.
 await route();const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ss-dec07-'));
 await b.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:dir});
 for(const [i,pg] of week.homeworkPapers.pages.entries()){
  await b.js(`const im=document.querySelectorAll('.homework-papers img')[${i}];im.loading='eager';await im.decode();`);
  expect(await b.js(`const im=document.querySelectorAll('.homework-papers img')[${i}];return im.naturalWidth===${pg.width}&&im.naturalHeight===${pg.height};`),'printable page decodes');
  await b.clickAt(`.homework-papers figure:nth-child(${i+1}) a[download]`);
  const file=path.join(dir,path.basename(pg.src));for(let n=0;n<100&&!fs.existsSync(file);n++)await b.wait(50);
  expect(fs.existsSync(file)&&fs.statSync(file).size>0,'worksheet downloads');
  if(server)expect(fs.readFileSync(file).equals(fs.readFileSync(path.join(arg('--site')||ROOT,pg.src))),'download has exact source bytes');
  await b.clickAt(`.homework-papers figure:nth-child(${i+1}) a[target="_blank"]`);
  const targets=await b.send('Target.getTargets');const target=targets.result.targetInfos.find(t=>t.url===new URL(pg.src,base).href);
  expect(!!target,'full-size page opens');if(target)await b.send('Target.closeTarget',{targetId:target.targetId});
 }
 await b.clickAt('.homework-papers [data-act=zoom]');
 expect(await b.js('return document.querySelector(".homework-papers").classList.contains("zoomed");'),'zoom works');
 await b.clickAt('.homework-papers [data-act=zoom]');
 const print=await b.send('Page.printToPDF',{paperWidth:8.5,paperHeight:11,printBackground:true,displayHeaderFooter:false});
 const bytes=Buffer.from(print.result.data,'base64'),raw=bytes.toString('latin1');
 expect((raw.match(/\/Type\s*\/Page\b/g)||[]).length===4,'exactly four print pages');
 expect((raw.match(/\/MediaBox\s*\[0 0 612 792\]/g)||[]).length===4,'all pages are Letter');
 if(process.env.SS_SHOTS)fs.writeFileSync(path.join(process.env.SS_SHOTS,'worksheets-letter.pdf'),bytes);
 await b.load(base+'#homework?week=2026-11-30');expect(await visible('.homework-papers img')===4,'previous homework preserved');
 await b.load(base+'#projects');expect((await text()).includes('Georgia Habitat'),'Projects preserved');
 expect(!b.errors.length,JSON.stringify(b.errors));expect(!b.failures.length,JSON.stringify(b.failures));
 if(server)expect(!server.missing.length,JSON.stringify(server.missing));
 console.log(`${checks} December7 homework browser checks passed on ${base}`);
}finally{b.close();server?.close();}
