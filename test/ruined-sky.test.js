'use strict';const assert=require('assert').strict;require('./battle.test');
describe('Ruined Sky generated client data',()=>{
 it('gives Escavalier the new selection and preserves Overcoat',()=>{
  const mon=Dex.species.get('escavalier');
  assert.deepEqual(mon.abilities,{0:'Tough Claws',1:'Divine Favor',H:'Lanceguard',S:'Hollow Hero'});
  assert.deepEqual(mon.passives,['overcoat']);
 });
 it('leaves Ruined Sky on Sirfetch’d only',()=>{
  assert.equal(Dex.species.get('sirfetchd').abilities[1],'Ruined Sky');
  assert.deepEqual(Dex.species.get('sirfetchd').passives,['steadfast']);
  assert.deepEqual(Object.keys(BattlePokedex).filter(id=>Object.values(Dex.species.get(id).abilities).includes('Ruined Sky')),['sirfetchd']);
 });
 it('exposes Mold Breaker and explains the Tailwind removal and retained type immunity',()=>{assert(Dex.getAbilityEffects('ruinedsky').has('moldbreaker'));assert.deepEqual(Dex.getAbilityDisplayComponents('ruinedsky'),['moldbreaker']);const a=Dex.abilities.get('ruinedsky');assert.match(a.desc,/ends Tailwind/);assert.match(a.desc,/does not bypass type immunities/);});
});
