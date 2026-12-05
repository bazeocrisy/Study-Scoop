import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {weekView} from '../../js/views/week.js';
import {vocabView} from '../../js/views/vocab.js';
import {validateWeek} from '../../js/lib/validate.js';
const week=JSON.parse(fs.readFileSync(new URL('../../data/2026-11-30.json',import.meta.url)));
const lessons=JSON.parse(fs.readFileSync(new URL('../../data/lessons/index.json',import.meta.url)));
const ctx={week,lessons,index:{current:'2026-11-16'},section:'week',today:new Date(2026,10,28),link:s=>`#${s}?week=${week.id}`,chapterLink:n=>`#math?ch=${n}`,actLink:(s,a)=>`#${s}?act=${a}`};
test('division announcement never points at a fractions practice test',()=>{
 const out=weekView(ctx).toString();
 const card=out.slice(out.indexOf('<h3>Division Review Quiz'),out.indexOf('</li>',out.indexOf('<h3>Division Review Quiz')));
 assert.match(card,/10 questions/);assert.doesNotMatch(card,/href=/);
 assert.match(out,/starts Chapter 8 with Lesson 8-1: Understand Equivalent Fractions/);
});
test('This Week recommends Chapter 8 and points straight to Lesson 8-1 (D44)',()=>{
 const out=weekView(ctx).toString();
 const box=out.slice(out.indexOf('math-week'),out.indexOf('</section>',out.indexOf('math-week')));
 assert.match(box,/Chapter 8: Fraction Equivalence and Comparison/);
 assert.match(box,/href="games\/lesson-8-1.html"/);
 assert.match(box,/Start with Lesson 8-1 · Understand Equivalent Fractions/);
 assert.doesNotMatch(box,/lesson-8-1.html#/);
});
test('This Week says Lessons 8-1 to 8-7 and the chapter-wide review are on Study Scoop, Chapter 7 stays for review (D47, D48, D49, D51)',()=>{
 const out=weekView(ctx).toString().replace(/<[^>]+>/g,'');
 assert.match(out,/Lessons 8-1 through 8-7 are on Study Scoop: 8-1, 8-2 \(Represent Equivalent Fractions\), 8-3 \(Represent Equivalent Fractions on a Number Line\), 8-4 \(Understand Fractions of Different Wholes\), 8-5 \(Compare Fractions with the Same Denominator\), 8-6 \(Compare Fractions with the Same Numerator\) and 8-7 \(Compare Fractions\)/);
 assert.match(out,/Open them from the Chapter 8 page in the Math tab/);
 assert.match(out,/Chapter 8 vocabulary, test tricks, practice questions and a chapter test are on the Chapter 8 page too/);
 assert.doesNotMatch(out,/coming soon/i,'nothing for Chapter 8 is still called coming soon');
 assert.doesNotMatch(out,/Lesson 8-6, are coming soon|not on Study Scoop yet/,'no lesson is still called upcoming');
 assert.doesNotMatch(out,/8-8 \(/,'no unbuilt lesson is listed as available');
 assert.match(out,/Chapter 7 stays open in the Math tab for fractions review/);
 for(const p of ['8-1','8-2','8-3','8-4','8-5','8-6','8-7']) assert.ok(fs.existsSync(new URL(`../../games/lesson-${p}.html`,import.meta.url)),p);
});
test('provided purple vocabulary words never show the old missing-list message',()=>{
 const out=vocabView({...ctx,section:'vocab'}).toString();
 assert.doesNotMatch(out,/purple words are not on this list yet/);
 assert.match(out,/6 words/);
});
test('optional study links and chapter scope notes are validated',()=>{
 const bad=structuredClone(week);bad.tests[0].practice='no';bad.mathStudyNote=12;
 assert(validateWeek(bad,week.id).some(x=>x.includes('practice')));
 assert(validateWeek(bad,week.id).some(x=>x.includes('mathStudyNote')));
});
