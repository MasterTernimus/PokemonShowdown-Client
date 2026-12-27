'use strict';
const assert = require('assert').strict;
require('./battle.test');
const learnsets = require('../play.pokemonshowdown.com/data/learnsets.js').BattleLearnsets;
describe('Requested audit follow-up client data', () => {
 for (const species of ['tauros', 'taurospaldeacombat', 'taurospaldeablaze', 'taurospaldeaaqua']) {
  for (const move of ['rockclimb', 'horndrill', 'fissure']) it(species + ' has current custom ' + move, () => {
   assert(learnsets[species].learnset[move].includes('9M'));
  });
 }
 for (const species of ['ursaring', 'ursaluna', 'ursalunabloodmoon']) it(species + ' has current custom Fissure', () => {
  assert(learnsets[species].learnset.fissure.includes('9M'));
 });
 for (const [id, power, type] of [['guillotine',120,'Steel'],['horndrill',130,'Rock'],['fissure',110,'Ground'],['sheercold',130,'Ice']]) {
  it(id + ' presents its approved power, type and quarter-HP cost', () => {
   const move = Dex.moves.get(id);
   assert.equal(move.basePower, power); assert.equal(move.type, type); assert(!move.ohko);
   assert(move.desc.includes('1/4')); assert(!move.desc.includes('1/8'));
  });
 }
 it('Seviper gets Strong Jaw from Rival Malice and Smile in a regular slot', () => {
  assert.deepEqual(Dex.species.get('Seviper').abilities, {
    0: 'Infiltrator',
    1: 'Whiplash',
    H: "Venam's Strike",
    S: 'Bloodstained Smile',
  });
  assert(Dex.getPassiveAbilityEffects('rivalmalice').has('strongjaw'));
  assert(!Dex.getAbilityEffects('sirius').has('strongjaw'));
  assert(Dex.abilities.get('rivalmalice').desc.includes('Strong Jaw'));
  assert(Dex.getAbilityEffects('rivalmalice').has('shedskin'));
  assert(Dex.getAbilityDisplayComponents('rivalmalice').includes('shedskin'));
  assert(Dex.abilities.get('rivalmalice').desc.includes('Shed Skin'));
 });
 it('shows Fallen Smile on the Megas and their partners, including the three merchants', () => {
  assert(Dex.getAbilityEffects('merchantofdeath').has('frisk'));
  for (const species of ['persian','greedent','delibird']) {
   assert.equal(Dex.species.get(species).abilities[species === 'persian' ? 0 : 'H'], 'Merchant of Death');
  }
  assert(Dex.getAbilityEffects('hellfireeclipse').has('worldinashes'));
  for (const id of ['hellfireeclipse','sirius','worldinashes','witchbeasttamer','bloodstainedsmile','omenedge','soulcremation','froststalker']) {
   const text = Dex.abilities.get(id).desc;
   assert(text.includes('Fallen Smile'), id);
   assert(!/\bElsa\b/i.test(text), id);
  }
 });
 it('Rousing Feast keeps Gluttony and exposes Cud Chew', () => {
  const effects = Dex.getAbilityEffects('rousingfeast');
  assert(effects.has('gluttony')); assert(effects.has('cudchew'));
  assert(Dex.getAbilityDisplayComponents('rousingfeast').includes('cudchew'));
 });
 it('Cud Chew and Rousing Feast describe the approved defensive second-bite effect', () => {
  for (const id of ['cudchew','rousingfeast']) {
   const description = Dex.abilities.get(id).desc;
   assert(/25%|0\.75/.test(description), id);
   assert(/switch/i.test(description), id);
   assert(/move/i.test(description), id);
  }
 });
});
