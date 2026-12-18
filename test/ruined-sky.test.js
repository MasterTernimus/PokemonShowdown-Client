'use strict';const assert=require('assert').strict;require('./battle.test');
describe('Ruined Sky generated client data',()=>{
 for(const[id,passives]of [['escavalier',['overcoat']],['sirfetchd',['steadfast']]])it(id+' has the optional signature and assigned passive',()=>{assert.equal(Dex.species.get(id).abilities[id==='sirfetchd'?'1':'H'],'Ruined Sky');assert.deepEqual(Dex.species.get(id).passives,passives);});
 it('lists exactly the two approved holders',()=>{assert.deepEqual(Object.keys(BattlePokedex).filter(id=>Object.values(Dex.species.get(id).abilities).includes('Ruined Sky')).sort(),['escavalier','sirfetchd']);});
 it('exposes Mold Breaker and explains the Tailwind removal and retained type immunity',()=>{assert(Dex.getAbilityEffects('ruinedsky').has('moldbreaker'));assert.deepEqual(Dex.getAbilityDisplayComponents('ruinedsky'),['moldbreaker']);const a=Dex.abilities.get('ruinedsky');assert.match(a.desc,/ends Tailwind/);assert.match(a.desc,/does not bypass type immunities/);});
});
