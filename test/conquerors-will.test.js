'use strict';
const assert = require('assert').strict;
require('./battle.test');
describe("Conqueror's Will client parity", () => {
 it('has exact Kingambit slots and components without rejected extras', () => {
  assert.deepEqual(Dex.species.get('kingambit').abilities, {
    0: 'Defiant',
    1: "Conqueror's Will",
    H: 'Inner Focus',
    S: 'Colourless King',
  });
  assert.deepEqual(Dex.species.get('kingambit').passives, ['supremeoverlord']);
  assert.deepEqual([...Dex.getAbilityEffects('conquerorswill')].sort(), ['conquerorswill','unnerve']);
  assert.equal(Dex.abilities.get('conquerorswill').shortDesc, 'Unnerve. Kowtow Cleave breaks screens and heals 1/8 HP once per entry.');
 });
});
