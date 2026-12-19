'use strict';
const assert = require('assert').strict;
const {Dex} = require('./helpers/isolated-dex.cjs')();

describe("Predator and Raptor's Grip", () => {
 it('shows the trap duration without any retired multipliers', () => {
  const species = Dex.species.get('Staraptor-Mega');
  assert.deepEqual(Array.from(species.passives), ['contrary']);
  const ability = Dex.abilities.get('predator');
  const display = Dex.getAbilityDisplayDetails(ability, species.passives, species.id);
  for (const info of [ability, display]) {
   assert.match(info.desc, /Raptor's Grip.*first foe.*Flying.*each entry.*end of the next turn/);
   assert.doesNotMatch(info.desc + ' ' + info.shortDesc, /1\.3x|1\.5x|2x|authority|Mountain/i);
  }
  assert.doesNotMatch(display.desc, /Contrary|Reverses stat/i);
 });
 it('explains the Ambipom exception to Technician', () => {
  assert.match(Dex.abilities.get('technician').desc, /Ambipom.*does not stack with Skill Link/);
 });
});
