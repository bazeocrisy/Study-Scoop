import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {vocabDefinition,vocabItems,validateTests,rng} from '../../js/lib/activities.js';
import {validateWeek} from '../../js/lib/validate.js';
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
test('subject menus list every activity once (no duplicate destinations)',()=>{
 for(const view of [spellingView,vocabView]){
  const s=view({...ctx,section:view===spellingView?'spelling':'vocab'}).s;
  const activities=[...s.matchAll(/href="([^\"]+)"/g)].map(m=>m[1]).filter(h=>h.includes('?act='));
  assert.equal(new Set(activities).size,activities.length,'no duplicate learning destinations');
  for(const a of (view===spellingView?['learn','cards','flash','letters','listen','misses']:['words','learn','choice','truefalse','fill','misses']))assert.ok(s.includes('?act='+a+'"'),'every activity stays reachable: '+a);
 }
});
test('first-attempt help exists in practice only; scored tests never render a help control',()=>{
 const item=vocabItems(week,'choice',rng(3))[0];
 const practice=itemCard({id:'activity'},item,'together',{items:{}}).s;
 assert.match(practice,/data-act="help"/);assert.match(practice,/Teach Me/);
 const scored=itemCard({id:'activity'},item,'test',{items:{}}).s;
 assert.doesNotMatch(scored,/data-act="help"|Teach Me|help-panel/);
});
test('reviewed learning meanings keep the teacher wording beside them on study cards',()=>{
 const s=vocabView({...ctx,section:'vocab',page:'words'}).s;
 for(const w of week.vocab.words){assert.ok(s.includes(w.def),w.word+' teacher wording');if(w.learningDef)assert.ok(s.includes(w.learningDef),w.word+' reviewed meaning');}
});
