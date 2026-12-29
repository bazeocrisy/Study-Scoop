import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../games/math-arcade/engine.js';
import {blank, normalize} from '../../games/math-arcade/store.js';
import {practiceKey, cleanPractice, readPractice, practicePool, exactFactsFor, toggleTable, toggleFact} from '../../games/math-arcade/practice.js';
for (const op of ['mul','div']) {
  test(op+' all twelve tables and exact facts', () => {
    const state={...E.blankState(op),settings:{}};
    assert.equal(practicePool(state),null);
    for(let table=1;table<=12;table++){
      const facts=exactFactsFor(op,table);
      assert.equal(facts.length,12);
      state.settings[practiceKey(op)]={tables:[table],facts:[]};
      const pool=practicePool(state);
      assert.equal(pool.size,op==='mul'?23:12);
      for(const id of pool) assert.ok(E.inTable(E.getFact(id),table));
      const ids=[facts[0].id,facts[11].id];
      state.settings[practiceKey(op)]={tables:[table],facts:ids};
      const recent=[];
      for(let i=0;i<30;i++){
        const id=E.pickNext(state,Date.now(),{pool:practicePool(state),recent,rand:()=>i%10/10}).id;
        assert.ok(ids.includes(id)); recent.push(id);
      }
    }
  });
  test(op+' multi-table selection, toggle, legacy and invalid input',()=>{
    const state={...E.blankState(op),settings:{[op==='div'?'tablesDiv':'tablesMul']:'7'}};
    assert.deepEqual(readPractice(state),{tables:[7],facts:[]});
    const chosen=toggleTable(readPractice(state),9,op);
    state.settings[practiceKey(op)]=chosen;
    assert.deepEqual(chosen.tables,[7,9]);
    assert.equal(practicePool(state).size,op==='mul'?44:24);
    const id=exactFactsFor(op,7)[0].id;
    assert.deepEqual(toggleFact(chosen,id,op).facts,[id]);
    assert.deepEqual(cleanPractice({tables:[0,7,7,13,'8'],facts:[null,'bogus',id,id]},op),{tables:[7],facts:[id]});
    assert.deepEqual(cleanPractice({tables:Array.from({length:12},(_,i)=>i+1)},op).tables,[]);
  });
}
test('settings survive normalized backup, without changing facts, profile or daily challenge',()=>{
  const state=blank();
  state.profile.stars=42;
  state.settings.practiceMul={tables:[2,7],facts:['7x8']};
  state.settings.practiceDiv={tables:[3,9],facts:[]};
  const restored=normalize(JSON.parse(JSON.stringify(state))).state;
  assert.deepEqual(restored.settings.practiceMul,state.settings.practiceMul);
  assert.deepEqual(restored.settings.practiceDiv,state.settings.practiceDiv);
  assert.deepEqual(restored.facts,state.facts);
  assert.deepEqual(restored.profile,state.profile);
  assert.deepEqual(restored.current,state.current);
});
