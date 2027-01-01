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
 it('removes the obsolete Ambipom exception from Technician', () => {
  assert.doesNotMatch(Dex.abilities.get('technician').desc, /Ambipom|Skill Link/);
 });
 for (const [species, ability, base, id, power, category] of [
  ['Aipom', 'Sticky Fingers', 'covet', 'snatchanddash', 65, 'Physical'],
  ['Ambipom', 'Whiplash', 'doublehit', 'sleightofhand', 40, 'Physical'],
  ['Ambipom', 'Technician', 'doublehit', 'sleightofhand', 40, 'Physical'],
  ['Ambipom', 'Unseen Hands', 'doublehit', 'sleightofhand', 40, 'Physical'],
  ['Poliwrath', 'Clinch', 'submission', 'breakerthrow', 95, 'Physical'],
  ['Politoed', 'Storm Song', 'icywind', 'frostsquall', 70, 'Special'],
 ]) {
  it(species + ' previews ' + id + ' with ' + ability, () => {
   const [preview] = Dex.getMegaMovePreviews(base, {species, ability});
   assert.equal(preview.move.id, id);
   assert.equal(preview.move.basePower, power);
   assert.equal(preview.move.category, category);
   assert(preview.move.shortDesc);
  });
 }
 it('keeps ordinary moves for other abilities', () => {
  for (const [species, ability, base] of [['Aipom','Pickup','covet'], ['Poliwrath','Swift Swim','submission'], ['Politoed','Drizzle','icywind']]) {
   assert.equal(Dex.getMegaMovePreviews(base, {species, ability}).length, 0);
  }
 });
});
