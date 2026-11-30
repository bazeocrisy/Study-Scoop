// Exercises the built/local site or the actual production URL via --url.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {ROOT,BASE,startBrowser,startServer} from './lib/harness.js';
const arg=(key)=>{const n=process.argv.indexOf(key);return n<0?null:process.argv[n+1];};
const server=arg('--url')?null:await startServer({root:arg('--site')?path.resolve(arg('--site')):ROOT});
const base=arg('--url')||server.origin+BASE;
const b=await startBrowser();let checks=0;
const expect=(v,msg)=>{assert.ok(v,msg);checks++;};
const text=()=>b.js('return document.getElementById("app").innerText;');
const visible=(sel)=>b.js(`return [...document.querySelectorAll(${JSON.stringify(sel)})].filter(el=>el.getClientRects().length).length;`);
async function click(sel){const before=await b.js('return document.getElementById("app").dataset.rendered;');await b.clickAt(sel);await b.waitFor(`document.getElementById('app').dataset.rendered !== ${JSON.stringify(before)}`);}
async function route(act=''){await b.load(base+'#homework?week=2026-11-30'+(act?'&act='+act:''));}
async function fill(sel,value){await b.js(`const el=document.querySelector(${JSON.stringify(sel)});el.value=${JSON.stringify(String(value))};el.dispatchEvent(new Event('input',{bubbles:true}));`);}
async function submitItem(id,a,bb){await fill(`form[data-item="${id}"] [name=a]`,a);await fill(`form[data-item="${id}"] [name=b]`,bb);await click(`form[data-item="${id}"] button[type=submit]`);}
try {
 for(const width of [360,390,768,1024,1366,1920]){
  await b.viewport(width,900);await route();
  for(const act of ['compare','equivalent','fluency','comprehension'])expect(await visible(`.hw-activity-grid a[href*="act=${act}"]`)===1,`${width}: ${act} entry`);
  expect(await b.js('return document.documentElement.scrollWidth <= document.documentElement.clientWidth;'),`${width}: entry overflow`);
  for(const act of ['compare','equivalent','fluency','comprehension']){
   await route(act);expect(await visible('.packet-page')===1,`${act} activity opens`);
   expect(await b.js('return document.documentElement.scrollWidth <= document.documentElement.clientWidth;'),`${width}: ${act} overflow`);
   expect(await visible('a[href^="#homework"]:not([href*="act="])')>0,'back to Homework exists');
   expect(await b.js('return [...document.querySelectorAll("#act-stage button, #act-stage input:not([type=radio]), #act-stage label.choice, #act-stage select, #act-stage summary")].filter(el=>el.getClientRects().length).every(el=>el.getBoundingClientRect().height>=44);'), `${width}: ${act} touch targets`);
   if(act!=='fluency')expect(await visible('.problem:not(.hw-offscreen)')===1,`one problem visible: ${act} at ${width}`);
   if(act==='fluency')expect(await visible('[data-fluency]')===6,'six manual reading fields');
   if(process.env.SS_SHOTS){fs.mkdirSync(process.env.SS_SHOTS,{recursive:true});await b.shot(path.join(process.env.SS_SHOTS,`${act}-${width}.png`));}
  }
 }
 // Original papers: real images, download clicks, full-size tabs and Letter printing.
 const papers=JSON.parse(fs.readFileSync(new URL('../data/2026-11-30.json',import.meta.url),'utf8')).homeworkPapers.pages;
 const downloadDir=fs.mkdtempSync(path.join(os.tmpdir(),'ss-nov30-downloads-'));
 await b.send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloadDir});
 await b.viewport(1366,900);await route();
 expect(await visible('.homework-papers img')===4,'exactly four original sheets');
 expect(await b.js('return JSON.stringify([...document.querySelectorAll(".homework-papers img")].map(im=>im.getAttribute("src")))')===JSON.stringify(papers.map(p=>p.src)),'original sheet order');
 for(let i=0;i<papers.length;i++){
  await b.js(`const im=document.querySelectorAll('.homework-papers img')[${i}];im.loading='eager';await im.decode();`);
  expect(await b.js(`const im=document.querySelectorAll('.homework-papers img')[${i}];return im.naturalWidth===${papers[i].width}&&im.naturalHeight===${papers[i].height};`),'image decodes at full resolution');
  await b.clickAt(`.homework-papers figure:nth-child(${i+1}) a[download]`);
  const file=path.join(downloadDir,path.basename(papers[i].src));
  for(let n=0;n<100&&!fs.existsSync(file);n++)await b.wait(50);
  expect(fs.existsSync(file)&&fs.statSync(file).size>0,'worksheet download saved');
  if(server)expect(fs.readFileSync(file).equals(fs.readFileSync(path.join(arg('--site')||ROOT,papers[i].src))),'download matches repository image bytes');
  await b.clickAt(`.homework-papers figure:nth-child(${i+1}) a[target="_blank"]`);
  const targets=await b.send('Target.getTargets');
  const target=targets.result.targetInfos.find(t=>t.url===new URL(papers[i].src,base).href);
  expect(!!target,'full-size tab opens correct original');
  if(target)await b.send('Target.closeTarget',{targetId:target.targetId});
 }
 await b.initScript('window.print=()=>{window.__homeworkPrinted=true;};');
 await b.load(base+'#homework?week=2026-11-30');
 await b.clickAt('.homework-papers [data-act=zoom]');
 expect(await b.js('return document.querySelector(".homework-papers").classList.contains("zoomed") && document.querySelector("[data-act=zoom]").getAttribute("aria-pressed") === "true";'),'zoom expands the gallery');
 await b.clickAt('.homework-papers [data-act=zoom]');
 expect(await b.js('return !document.querySelector(".homework-papers").classList.contains("zoomed");'),'zoom resets the gallery');
 await b.clickAt('.homework-papers [data-act=print]');
 await b.waitFor('window.__homeworkPrinted===true');
 expect(await b.js('return window.__homeworkPrinted===true;'),'Print the homework calls print');
 await b.js('await Promise.all([...document.querySelectorAll(".homework-papers img")].map(im=>{im.loading="eager";return im.decode();}));');
 const printed=await b.send('Page.printToPDF',{paperWidth:8.5,paperHeight:11,printBackground:true,displayHeaderFooter:false});
 expect(!!printed.result?.data,'Letter PDF generated');
 const pdf=Buffer.from(printed.result.data,'base64');
 const pdfObjects=pdf.toString('latin1');
 expect((pdfObjects.match(/\/Type\s*\/Page\b/g)||[]).length===4,'print contains exactly four pages');
 expect((pdfObjects.match(/\/MediaBox\s*\[0 0 612 792\]/g)||[]).length===4,'all four pages are US Letter');
 fs.writeFileSync(path.join(downloadDir,'originals-letter.pdf'),pdf);
 console.log('Original worksheets download and print evidence: '+downloadDir);
 await b.viewport(390,844);
 await route('compare');
 await submitItem('p1l', 2, 6);
 expect((await text()).includes('Count all the equal parts'),'incorrect answer has feedback');
 await click('[data-act=help]');
 expect((await text()).includes('Help: step 1'),'progressive help');
 const comparisons = [[6,3,'<'],[3,2,'<'],[4,4,'='],[2,8,'>'],[4,6,'>'],[6,6,'='],
  [8,3,'<'],[2,4,'>'],[8,6,'<'],[6,3,'<'],[4,2,'<'],[8,3,'<']];
 for(const [i,[left,right,symbol]] of comparisons.entries()){
  const id='p'+(i+1);
  expect(await visible('.hw-fraction svg')===2,'both fraction models display');
  await submitItem(id+'l',1,left);
  await submitItem(id+'r',1,right);
  const form=`form[data-item="${id}compare"]`;
  const choice={'<':0,'>':1,'=':2}[symbol];
  await b.clickAt(`${form} label:has(input[type=radio][value="${choice}"])`);
  await click(`${form} button[type=submit]`);
  expect(await visible(`${form} .feedback.ok`)===1,`comparison ${id} accepts ${symbol}`);
  if(i<11) await click('[data-hw-nav="1"]');
 }
 expect((await text()).includes('36 of 36'),'all comparison items completed');
 await route('equivalent');
 const equivalents=[[2,4],[2,8],[3,6],[4,6],[6,8],[6,10],[3,9],[8,12]];
 for(const [i,[n,d]] of equivalents.entries()){
  expect(await visible('.hw-fraction svg')===2,'paired number lines display');
  await submitItem('eq'+(i+1),n,d);
  if(i<7)await click('[data-hw-nav="1"]');
 }
 expect((await text()).includes('8 of 8'),'all equivalent fractions completed');
 await route('fluency');
 expect((await text()).includes('178 words'),'class passage word count');
 expect(await visible('a[href$="clean-pumpkin-fluency.webp"]')===1,'fluency passage opens');
 await b.clickAt('[data-reading-timer=start]');
 await b.waitFor('document.querySelector("[data-timer-display]").textContent === "0:59"');
 await b.js('window.Date.now = ((now) => () => now() + 60000)(Date.now.bind(Date));');
 await b.waitFor('document.querySelector("[data-timer-status]").textContent === "Time is up."');
 await b.clickAt('[data-reading-timer=reset]');
 expect((await text()).includes('1:00'),'timer resets');
 for(let n=1;n<=3;n++){
  await fill(`[data-fluency=right${n}]`,175);
  await fill(`[data-fluency=errors${n}]`,3);
 }
 expect((await text()).includes('3 of 3 reading attempts recorded'),'three manual readings');
 await route();
 await route('fluency');
 await b.load(base);
 await route('fluency');
 expect((await text()).includes('3 of 3 reading attempts recorded'),'reading records survive reload');
 await route('comprehension');
 expect(await visible('a[href$="clean-pumpkin-fluency.webp"]')===1,'comprehension links to the passage');
 for(const [i,response] of ['My answer names something entirely different.','Annual means something that happens every year.'].entries()){
  const id='c'+(i+1);
  await fill(`#${id}-text`,response);
  await click(`form[data-item=${id}] button[type=submit]`);
  expect((await text()).includes('Compare your answer'),'written answer shown for grown-up review');
  await b.load(base);
  await route('comprehension');
  expect(await b.js(`return document.getElementById("${id}-text").value`)===response,'written response survives reload');
  if(i===0)await click('[data-hw-nav="1"]');
 }
 await b.media('print');
 expect(await visible('form[data-item]')===2,'both written answers printable');
 await b.media();
 await b.load(base+'#homework?week=2026-11-09');
 expect(await visible('.homework-papers img')===4,'November 9 worksheets still available');
 expect(b.errors.length===0,JSON.stringify(b.errors));expect(b.failures.length===0,JSON.stringify(b.failures));if(server)expect(server.missing.length===0,JSON.stringify(server.missing));
 console.log(`${checks} November 30 homework browser checks passed on ${base}`);
}finally{b.close();server?.close();}
