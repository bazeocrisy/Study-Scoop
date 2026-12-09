import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateTests} from '../../js/lib/activities.js';
import {validateChapters} from '../../js/lib/chapters.js';
import {weekView} from '../../js/views/week.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../../'+p,import.meta.url)));
const w=read('data/2026-12-07.json'),t=read('data/tests/2026-12-07.json'),lessons=read('data/lessons/index.json');
test('Dec7 source words, teacher definitions, dates and homework receipt remain faithful',()=>{
 assert.deepEqual(w.spelling.words.map(x=>x.word),'longest smoothest coldest clearest tallest happiest oldest smallest fastest shiniest boldest loudest'.split(' '));
 assert.deepEqual(w.vocab.words.map(x=>x.def),['anxious or fearful that something bad will happen','a section of a community with streets on all of its sides','having plenty of space','protect and care for lovingly','happy; pleased','absolutely necessary; extremely important']);
 assert.deepEqual(w.tests.map(x=>x.date),['2026-12-11','2026-12-11','2026-12-14']);
 assert.equal(w.homework.filter(x=>x.source==='received').length,4);
 assert.equal(w.homework.find(x=>x.title==='Reading Log').source,'newsletter');
 assert.equal(w.homeworkPapers.pages.length,4);assert.equal(w.homeworkPapers.recreated,true);
 assert.equal(read('data/weeks.json').current,'2026-12-07');
});
test('native teacher-source questions accept exact words and reject substituted learning definitions',()=>{
 assert.deepEqual(validateTests(t,w),[]);
 const copy=structuredClone(t);copy.vocab.items[3].prompt=copy.vocab.items[3].prompt.replace(w.vocab.words[3].def,w.vocab.words[3].learningDef);
 assert(validateTests(copy,w).some(x=>/quote/.test(x)));
});
test('Chapter8 test links open actual review test and malformed external destinations are rejected',()=>{
 const ctx={week:w,lessons,index:read('data/weeks.json'),today:new Date(2026,11,5),link:s=>'#'+s,chapterLink:n=>'#math?ch='+n,actLink:(s,a)=>'#'+s+'?act='+a};
 assert.match(String(weekView(ctx)),/href="games\/chapter-8-review.html#test"/);
 assert.deepEqual(validateChapters(lessons),[]);
 const bad=structuredClone(lessons);bad.chapters.find(x=>x.id===8).testHref='https://example.com/test';assert(validateChapters(bad).length);
});
