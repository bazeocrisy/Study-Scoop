import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {packetItems,validatePacket} from '../../js/lib/homework.js';
import {check,helpSteps} from '../../js/lib/lessons.js';
import {activityInfo} from '../../js/lib/activities.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));
const packet=read('data/homework/2026-12-07.json');
const week=read('data/2026-12-07.json');
const dividends=[
 [15,25,35,55,50,60,10,45,0,20,5,30,40,20,15,0,35,40,55,10,5,60,25,50,30,45,10,60,55,45],
 [84,36,132,0,60,108,24,96,12,120,144,48,120,72,0,36,96,12,24,108,144,84,48,132,60,108,72,96,144,132]
];
test('December7 has four real activities, 60 ordered source facts and recomputed integer keys',()=>{
 assert.deepEqual(validatePacket(packet,'2026-12-07'),[]);
 assert.deepEqual(packet.pages.map(p=>p.id),['fives','twelves','fluency','comprehension']);
 for(const [index,divisor] of [5,12].entries()) {
  const page=packet.pages[index];assert.equal(page.problems.length,30);
  page.problems.forEach((p,i)=>{
   assert.equal(p.n,i+1);const it=p.items[0];
   assert.equal(it.prompt,`${dividends[index][i]} ÷ ${divisor} = ?`);
   const answer=dividends[index][i]/divisor;
   assert.equal(it.answer,answer);assert.equal(check(it,{answer:String(answer)}).status,'correct');
   assert.equal(check(it,{answer:String(answer+1)}).status,'notyet');
   assert.ok(helpSteps(it).length>=3);assert.match(it.explain,/because.*×/);
  });
 }
 for(const page of packet.pages)assert.ok(activityInfo('homework',page.id));
 assert.equal(packetItems(packet).length,62);
 assert.equal(packet.saveInTab,undefined);
});
test('Turtle source passage has all182 words and every exact cumulative line count',()=>{
 const pg=packet.pages[2];assert.equal(pg.fluency.words,182);
 assert.equal(pg.passage.text.split(/\s+/).length,182);
 assert.deepEqual(pg.passage.lines.map(l=>l.count),[12,23,34,44,55,66,79,92,107,119,129,139,151,163,175,182]);
 assert.equal(pg.passage.lines.map(l=>l.text).join(' '),pg.passage.text);
 assert.match(pg.passage.text,/^Turtle was nervous\./);
 assert.ok(pg.passage.text.endsWith('beautifully. “Hooray for Turtle!” the audience cheered.'));
 for(const change of [p=>{p.pages[2].passage.lines[0].count=13},p=>{p.pages[2].passage.lines[0]=null},p=>{p.pages[2].fluency.words=181}]){
  const bad=structuredClone(packet);change(bad);assert.ok(validatePacket(bad,'2026-12-07').length);
 }
});
test('both source questions require sentence parts but leave meaning to adult review',()=>{
 const qs=packet.pages[3].problems.map(p=>p.items[0]);
 assert.deepEqual(qs.map(q=>q.prompt),['What does the phrase “butterflies in his stomach” mean?','What happened at the end of the story?']);
 for(const q of qs){
  assert.equal(check(q,{text:''}).status,'empty');
  assert.notEqual(check(q,{text:'Nervous.'}).status,'correct');
  assert.equal(check(q,{text:q.example}).status,'correct');
  assert.match(q.explain,/checks sentence parts only/);
 }
});
test('only four actual assignments are received; reading log remains missing and gallery is a recreation',()=>{
 assert.equal(week.homework.filter(h=>h.source==='received').length,4);
 assert.equal(week.homework.find(h=>h.title==='Reading Log').source,'newsletter');
 assert.match(week.homework.find(h=>h.title==='Reading Log').status,/No reading log sheet/);
 assert.deepEqual(week.homework.filter(h=>h.source==='received').map(h=>h.practice.act),packet.pages.map(p=>p.id));
 assert.equal(week.homeworkPapers.recreated,true);
 assert.equal(week.homeworkPapers.pages.length,4);
 for(const p of week.homeworkPapers.pages)assert.ok(fs.existsSync(new URL('../../'+p.src,import.meta.url)));
});
