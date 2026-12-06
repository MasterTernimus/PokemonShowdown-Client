'use strict';
const assert = require('assert').strict;
const {Dex} = require('./helpers/isolated-dex.cjs')();
const snapshot = require('../server-data-sync-manifest.json').snapshot.species;
describe('Approved final stats and Gyarados distribution', () => {
 it('keeps independently requested Ursaluna spreads at 575 and 580 BST', () => {
  for (const [id, stats] of Object.entries({ursaluna:{hp:130,atk:140,def:115,spa:45,spd:95,spe:50},ursalunabloodmoon:{hp:115,atk:70,def:124,spa:135,spd:84,spe:52}})) {
   assert.deepEqual({...Dex.species.get(id).baseStats},stats,id);
   assert.deepEqual(snapshot[id].baseStats,stats,id+' manifest');
   assert.equal(Dex.species.get(id).bst,id === 'ursaluna' ? 575 : 580,id);
  }
 });
 it('offers Intimidate and shares Tempest Fury passive without changing Mega selection', () => {
  assert.deepEqual({...Dex.species.get('gyarados').abilities},{0:'Unbridled Wrath',1:'Intimidate',H:'Moxie'});
  assert.deepEqual([...Dex.species.get('gyarados').passives],['tempestfury']);
  assert.deepEqual({...Dex.species.get('gyaradosmega').abilities},{0:'Unleashed Ego'});
  assert.deepEqual([...Dex.species.get('gyaradosmega').passives],['tempestfury']);
  for(const id of ['gyarados','gyaradosmega'])assert.deepEqual(snapshot[id].passives,['tempestfury']);
  assert.equal([...Dex.getAbilityEffects('tempestfury')].filter(x=>x==='angerpoint').length,1);
 });
 it('documents Skull Bash cooldown after completing the move', () => {
  assert.match(Dex.moves.get('skullbash').desc,/different damaging move|another damaging move/i);
 });
});
