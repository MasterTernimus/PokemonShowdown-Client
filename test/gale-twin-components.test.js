'use strict';
const assert = require('assert').strict;
require('./battle.test');
const approved = {
 galebloom: {
  "effects": [
    "galebloom",
    "shielddust"
  ],
  "shortDesc": "Shield Dust; first Flying foe HP hit each entry gives +1 Speed and boosts an ally's Sp. Atk.",
  "desc": "Full local Shield Dust blocks incoming move secondary effects on this Pokemon, while retaining effects on the attacker and primary move effects. Shield Dust follows normal ability bypass rules. Once per actual entry, its first Flying attack hit to damage a foe's HP raises its own Speed by 1 stage, even without an ally. Separately, its first such hit with a living adjacent ally raises the lowest HP-percentage adjacent ally's Sp. Atk by 1 stage. Multi-hit and spread moves do not multiply either boost. Misses, immunity, protection, Substitute-only damage, allied hits, status moves and residual damage do not trigger either boost. Suppression disables these effects without renewing spent boosts; ability restarts or reacquisition do not reset them. Actual reentry resets both boosts."
},
 twincrests: {
  effects: ['twincrests'],
  shortDesc: 'Sp. Atk copies Attack. Single-target contact moves hit again for 20%, or 30% at half HP or less.',
  desc: 'Sp. Atk uses unboosted Attack, including EVs, IVs and nature, then applies its own stages and modifiers. Eligible single-target contact attacks hit twice. The second hit deals 20% damage, or 30% at half HP or less. No extra secondary effects or retargeting. Does not stack with other extra hits.',
 },
};
describe('Approved Gale Bloom and Twin Crests component metadata', () => {
 it('regular Haxorus displays Rivalry while Mega retains Twin Crests without Rivalry', () => {
  const regular=Dex.species.get('haxorus'), mega=Dex.species.get('haxorusmega');
  assert.deepEqual(regular.passives,['rivalry']);assert.deepEqual(mega.passives,['twincrests']);
  assert.deepEqual(regular.abilities,{0:'Sharpness',1:'Raging Storm',H:'Supreme Overlord'});assert.deepEqual(mega.abilities,{0:"Hegemon's Will"});
  assert.deepEqual([...Dex.getAbilityEffects(regular.passives[0])].sort(),['rivalry']);
  assert.deepEqual([...Dex.getAbilityEffects(mega.passives[0])].sort(),['twincrests']);
  assert(Dex.getAbilityDisplayDetails(Dex.abilities.get(mega.passives[0]),[],mega.id).desc.includes('30% at half HP'));
 });
 for (const [id, expected] of Object.entries(approved)) {
  it(id + ' exposes its approved effect identity for teambuilder search', () => {
   assert.deepEqual([...Dex.getAbilityEffects(id)].sort(), expected.effects);
  });
  it(id + ' keeps exact full local prose across installed data, Dex and sync manifest', () => {
   const raw = require('../play.pokemonshowdown.com/data/abilities.js').BattleAbilities;
   const snapshot = require('../server-data-sync-manifest.json').snapshot.abilities;
   for (const key of ['shortDesc', 'desc']) {
    assert.equal(Dex.abilities.get(id)[key], expected[key], id + ' Dex ' + key);
    assert.equal(raw[id][key], expected[key], id + ' installed ' + key);
    assert.equal(snapshot[id][key], expected[key], id + ' manifest ' + key);
   }
  });
 }
});
