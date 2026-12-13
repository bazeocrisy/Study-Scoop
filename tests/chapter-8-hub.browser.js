// D49: the Chapter 8 hub (games/chapter-8.html) and its links, in a real browser.
// Math > Choose Your Chapter shows one compact Chapter 8 card; the hub matches Chapter 7's layout; Lessons lists 8-1 to 8-7;
// the six cards link to real content (Chapter 8 Review, D51); every lesson links back to Chapter 8 and Study Scoop Home; old direct links still work.
import assert from 'node:assert/strict';
import path from 'node:path';
import {ROOT,BASE,startServer,startBrowser} from './lib/harness.js';
const arg=process.argv.indexOf('--site');
const server=await startServer({root:arg<0?ROOT:path.resolve(process.argv[arg+1])});
const b=await startBrowser();let checks=0;
const expect=(value,label)=>{assert.ok(value,label);checks++};
const eq=(a,e,label)=>{assert.deepEqual(a,e,label);checks++};
const site=server.origin+BASE;
async function open(url){
  const loaded=new Promise(r=>{const t=setInterval(async()=>{try{if(await b.js('return document.readyState==="complete" && !!document.querySelector("h1");')){clearInterval(t);r();}}catch{}},50);setTimeout(()=>{clearInterval(t);r();},10000);});
  await b.send('Page.navigate',{url:'about:blank'});await b.wait(50);
  await b.send('Page.navigate',{url});await loaded;
}
const LESSONS=[['8-1','Understand Equivalent Fractions'],['8-2','Represent Equivalent Fractions'],['8-3','Represent Equivalent Fractions on a Number Line'],['8-4','Understand Fractions of Different Wholes'],['8-5','Compare Fractions with the Same Denominator'],['8-6','Compare Fractions with the Same Numerator'],['8-7','Compare Fractions']];
try{
  await b.viewport(1280,900,false);
  // Math > Choose Your Chapter: Chapter 8 is one compact card like Chapter 7.
  await b.load(site+'#math?week=2026-11-30');
  const cards=await b.js('return [...document.querySelectorAll(".chapter-card")].map(c=>({ch:c.dataset.chapter,tag:c.tagName,href:c.getAttribute("href"),links:c.querySelectorAll("a").length,parts:[...c.querySelectorAll("[class^=mc-]")].map(x=>x.className).join(" "),h:Math.round(c.getBoundingClientRect().height),status:c.querySelector(".chapter-status").textContent}));');
  const c7=cards.find(c=>c.ch==='7'),c8=cards.find(c=>c.ch==='8');
  eq([c8.tag,c8.href,c8.links],['A','games/chapter-8.html',0],'Chapter 8 card is one link to the hub with no nested buttons');
  eq(c8.parts,c7.parts,'Chapter 8 card has the same icon, title, description and chevron as Chapter 7');
  expect(c8.status==='Currently studying','Chapter 8 keeps “Currently studying” in a Chapter 8 week: '+c8.status);
  expect(Math.abs(c8.h-c7.h)<=40,'Chapter 8 card is compact like Chapter 7 ('+c8.h+' vs '+c7.h+' px)');
  // Old #math?ch=8 link still leads to Chapter 8.
  await b.load(site+'#math?ch=8&week=2026-11-30');
  expect(await b.js('return !!document.querySelector("a[href=\\"games/chapter-8.html\\"]");'),'old #math?ch=8 link offers the Chapter 8 hub');
  // The hub.
  await open(site+'games/chapter-8.html');
  eq(await b.js('return document.querySelector("h1").textContent;'),'Chapter 8: Fraction Equivalence and Comparison','hub title');
  const tiles=await b.js('return [...document.querySelectorAll(".menu > .tile")].map(t=>[t.querySelector(".stepn").textContent,t.querySelector(".t").textContent,t.tagName,t.getAttribute("href"),t.classList.contains("soon")]);');
  eq(tiles.map(t=>t[1]),['Vocabulary','Lessons 8-1 to 8-7','Homework','Test Tricks','Practice Questions','Chapter Test','Chapter 8 Topic Test Review: Fraction Flavors'],'six numbered category cards in Chapter 7’s order, then the Topic Test Review (D55)');
  eq(tiles.map(t=>t[0]),['Step 1','Step 2','Step 3','Step 4','Step 5','Step 6','Step 7'],'cards are numbered');
  eq(tiles.map(t=>[t[1],t[2],t[3]]),[['Vocabulary','A','chapter-8-review.html#vocab'],['Lessons 8-1 to 8-7','A','#lessons'],['Homework','A','chapter-8-homework.html'],['Test Tricks','A','chapter-8-review.html#tricks'],['Practice Questions','A','chapter-8-review.html#practice'],['Chapter Test','A','chapter-8-review.html#test'],['Chapter 8 Topic Test Review: Fraction Flavors','A','fraction-flavors.html']],'all seven cards are links to real content (D51, D55)');
  expect(tiles.every(t=>!t[4])&&!/Coming soon/i.test(await b.js('return document.body.innerText;')),'no “Coming soon” card or text is left (D51)');
  // Chapter 8 Review (D51): each of the four cards opens its section; the page links back to Chapter 8 and Study Scoop Home.
  for(const [card,title] of [['vocab','Vocabulary'],['tricks','Test Tricks'],['practice','Practice Questions'],['test','Chapter Test']]){
    await open(site+'games/chapter-8.html');
    await b.js(`document.querySelector('.menu > .tile[data-menu="${card}"]').click();`);
    await b.waitFor(`location.pathname.endsWith("chapter-8-review.html") && location.hash==="#${card}" && !!document.querySelector("h1")`);
    eq(await b.js('return document.querySelector("h1").textContent;'),title,`${title} card opens the Chapter 8 Review ${card} section`);
    const rl=await b.js('return [...document.querySelectorAll(".topbar a")].map(a=>[a.textContent.trim(),a.getAttribute("href")]);');
    expect(rl.some(l=>l[0]==='‹ Back to Chapter 8'&&l[1]==='chapter-8.html')&&rl.some(l=>/Study Scoop Home/.test(l[0])&&l[1]==='../index.html#week'),`${title}: Back to Chapter 8 and Study Scoop Home`);
  }
  await b.js('document.querySelector(".topbar a[href=\\"chapter-8.html\\"]").click();');
  await b.waitFor('location.pathname.endsWith("chapter-8.html") && !!document.querySelector(".menu")');
  expect(true,'Back to Chapter 8 from the review returns to the hub');
  await open(site+'games/chapter-8.html');
  const nav=await b.js('return [...document.querySelectorAll(".topbar a")].map(a=>[a.textContent.trim(),a.getAttribute("href")]);');
  eq(nav,[['‹ Back to Study Scoop','../index.html#math'],['🏠 Study Scoop Home','../index.html#week']],'hub has Back and Home');
  // Lessons list.
  await b.js('document.querySelector(".tile[href=\\"#lessons\\"]").click();');await b.waitFor('location.hash==="#lessons" && !!document.querySelector(".lesson-list")');
  const list=await b.js('return [...document.querySelectorAll(".lesson-list a")].map(a=>[a.dataset.lesson,a.querySelector(".t").textContent,a.getAttribute("href")]);');
  eq(list,LESSONS.map(([n,t])=>[n,t,`lesson-${n}.html`]),'Lessons lists 8-1 to 8-7 in order with full titles');
  expect(await b.js('return document.activeElement===document.querySelector("h1");'),'focus moves to the new heading');
  eq(await b.js('return [...document.querySelectorAll(".topbar a")].map(a=>a.getAttribute("href"));'),['#home','../index.html#math','../index.html#week'],'Lessons has Back to Chapter 8, Back to Study Scoop and Home');
  // Every link on the hub resolves.
  const hrefs=await b.js('return [...new Set([...document.querySelectorAll("a")].map(a=>a.href))];');
  await open(site+'games/chapter-8.html#home');
  const all=[...new Set([...hrefs,...await b.js('return [...document.querySelectorAll("a")].map(a=>a.href);')])].filter(h=>!h.includes('#')||!h.split('#')[0].endsWith('chapter-8.html'));
  for(const h of all){const r=await fetch(h.split('#')[0]);expect(r.status===200,'link resolves: '+h);}
  // Each lesson: opens directly (old links still work) and links back to Chapter 8 and Study Scoop Home.
  for(const [n] of LESSONS){
    await open(site+`games/lesson-${n}.html`);
    const links=await b.js('return [...document.querySelectorAll("header a")].map(a=>[a.textContent.trim(),a.getAttribute("href")]);');
    expect(links.some(l=>l[0]==='‹ Back to Chapter 8'&&l[1]==='chapter-8.html#lessons'),`Lesson ${n}: Back to Chapter 8`);
    expect(links.some(l=>/Study Scoop Home/.test(l[0])&&l[1]==='../index.html#week'),`Lesson ${n}: Study Scoop Home`);
  }
  await b.js('document.querySelector("header a[href=\\"chapter-8.html#lessons\\"]").click();');
  await b.waitFor('location.pathname.endsWith("chapter-8.html") && !!document.querySelector(".lesson-list")');
  expect(true,'Back to Chapter 8 from a lesson opens the Lessons list');
  // Responsive: no sideways scroll; tap targets at least 44 px.
  for(const [w,mobile] of [[360,true],[390,true],[768,true],[1024,false],[1366,false]]){
    await b.viewport(w,800,mobile);
    for(const h of ['#home','#lessons']){
      await open(site+'games/chapter-8.html'+h);
      const m=await b.js('return {over:document.documentElement.scrollWidth-innerWidth,small:[...document.querySelectorAll("a,button,.tile")].filter(x=>{const r=x.getBoundingClientRect();return r.width&&r.height<44;}).map(x=>x.textContent.trim().slice(0,20))};');
      expect(m.over<=0,`hub ${h} fits at ${w}px`);
      eq(m.small,[],`hub ${h} touch targets at ${w}px`);
    }
  }
  eq(b.failures,[],'no failed requests');
  eq(b.errors,[],'no script errors');
  console.log(`chapter-8-hub.browser.js: ${checks} checks passed`);
}finally{b.close();server.close();}
