'use strict';
const assert=require('assert').strict;
require('./battle.test');
describe('Dodrio approved stat transfer',()=>{
 it('keeps the final approved 110 Attack and 110 Speed spread',()=>{
  const p=Dex.species.get('dodrio');
  assert.deepEqual(p.baseStats,{hp:78,atk:110,def:77,spa:60,spd:71,spe:110});assert.equal(p.bst,506);
  assert.deepEqual(p.types,['Ground','Flying']);
  assert.deepEqual(p.abilities,{0:'Tripwire Kick',1:'Speed Boost',H:'Guts'});
 });
});
