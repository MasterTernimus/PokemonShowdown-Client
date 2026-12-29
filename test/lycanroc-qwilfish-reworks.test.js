'use strict';
const assert=require('assert').strict;
require('./battle.test');
describe('Lycanroc and Qwilfish client parity',()=>{
 for(const [id, passive, trait] of [
  ['linoone','trailguard','gluttony'], ['corsola','reefguard','naturalrecovery'],
  ['corsolareborn','reefguard','naturalrecovery'], ['qwilfish','quillguard','poisonpoint'],
  ['farfetchd','leekguard','sharpness'],
 ])it(id+' displays its Regional Guard and retained trait',()=>{
  assert.deepEqual(Dex.species.get(id).passives,[passive]);
  assert(Dex.getAbilityEffects(passive).has(trait));
  assert.match(Dex.abilities.get(passive).desc,/50%|1\.5/);
 });
 for(const id of ['keenhunt','bloodchallenge','quillguard'])it(id+' shows the current effects',()=>{
  const expected=require('../server-data-sync-manifest.json').snapshot.abilities[id];
  const actual=Dex.abilities.get(id),raw=require('../play.pokemonshowdown.com/data/abilities').BattleAbilities[id];
  assert(actual.exists);for(const key of ['desc','shortDesc']){assert.equal(actual[key],expected[key]);assert.equal(raw[key],expected[key]);}
 });
 it('Qwilfish has Quill Guard and its Hisuian form has Iron Barbs',()=>{
  assert.deepEqual(Dex.species.get('qwilfish').passives,['quillguard']);
  assert.match(Dex.abilities.get('quillguard').shortDesc,/50%/);
  assert.deepEqual(require('../play.pokemonshowdown.com/data/pokedex').BattlePokedex.qwilfish.passives,['quillguard']);
  const effects=Dex.getAbilityEffects('quillguard');assert(effects.has('roughskin'));assert(effects.has('poisonpoint'));assert(!effects.has('toxicdebris'));
  assert.deepEqual(Dex.species.get('qwilfishhisui').passives,['ironbarbs']);assert.deepEqual(Dex.species.get('overqwil').passives,['aftermath']);
 });
});
