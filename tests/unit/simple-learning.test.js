import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {vocabDefinition,vocabItems,validateTests,rng} from '../../js/lib/activities.js';
import {validateWeek} from '../../js/lib/validate.js';
import {weekView} from '../../js/views/week.js';
import {spellingView} from '../../js/views/spelling.js';
import {vocabView} from '../../js/views/vocab.js';
import {itemCard} from '../../js/views/lesson.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));
const week=read('data/2026-11-30.json');
const ctx={week,index:{current:week.id},weekId:week.id,section:'week',isCurrent:true,today:new Date(2026,10,28),lessons:read('data/lessons/index.json'),link:s=>'#'+s,chapterLink:n=>'#math?ch='+n,actLink:(s,a)=>'#'+s+'?act='+a,testLink:k=>'#tests?test='+k,misses:{}};
test('reviewed assigned teaching meaning fixes the noun/verb mismatch while retaining exact school wording',()=>{
 const w=week.vocab.words.find(w=>w.word==='assigned');
 assert.equal(w.def,'a task given to you for someone to complete');
 assert.equal(vocabDefinition(w),'Gave someone a task to do');
 for(const mode of ['choice','truefalse','fill']){
  const bank=vocabItems(week,mode,rng(2));
  for(const item of bank){
   assert.ok(!JSON.stringify(item).includes(w.def),'no inaccurate noun definition in instructional questions, hints, answers or feedback');
  }
 }
 const authored=read('data/tests/2026-11-30.json');assert.deepEqual(validateTests(authored,week),[]);
 assert.ok(!JSON.stringify(authored.vocab).includes(w.def),'authored tests also use reviewed meaning');
 const broken=structuredClone(week);broken.vocab.words[0].learningDef=42;
 assert.ok(validateWeek(broken,week.id).some(e=>e.includes('learningDef')));
});
test('homepage has exactly four subject links and keeps school detail inside closed disclosures',()=>{
 const s=weekView(ctx).s;
 assert.equal((s.match(/subject-launch"/g)||[]).length,4);
 assert.equal((s.match(/<details/g)||[]).length,2);
 assert.ok(!s.includes('<details open'));
 for(const href of ['#math','#spelling?act=listen','#vocab?act=choice','#reading','#homework','#newsletter','#skills'])assert.ok(s.includes('href="'+href+'"'),href);
 for(const field of [...week.tests.map(t=>t.title),...week.events.map(t=>t.text),...week.homework.map(t=>t.title)])assert.ok(s.includes(field.replace(/&/g,'&amp;')),field);
});
test('subject menus have a unique destination per primary or optional activity',()=>{
 for(const view of [spellingView,vocabView]){
  const s=view({...ctx,section:view===spellingView?'spelling':'vocab'}).s;
  const activities=[...s.matchAll(/href="([^\"]+)"/g)].map(m=>m[1]).filter(h=>h.includes('?act='));
  assert.equal(new Set(activities).size,activities.length,'no duplicate learning destinations');
  assert.match(s,/<details class="quiet-details"><summary id="h-menu">More practice/);
 }
});
test('first-attempt help exists in practice only; scored tests never render a help control',()=>{
 const item=vocabItems(week,'choice',rng(3))[0];
 const practice=itemCard({id:'activity'},item,'together',{items:{}}).s;
 assert.match(practice,/data-act="help"/);assert.match(practice,/Teach Me/);
 const scored=itemCard({id:'activity'},item,'test',{items:{}}).s;
 assert.doesNotMatch(scored,/data-act="help"|Teach Me|help-panel/);
});
