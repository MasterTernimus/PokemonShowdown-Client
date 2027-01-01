'use strict';
const assert=require('assert').strict;const {Dex}=require('./helpers/isolated-dex.cjs')();
describe('Player-facing ability prose cleanup',()=>{
 it('shows Cursed Body, Patchwork Heart and the standalone curse effects',()=>{
  const a=Dex.abilities.get('cursedmarionette');
  const effects=Dex.getAbilityEffects(a.id);
  assert(effects.has('cursedbody') && effects.has('patchworkheart') && !effects.has('misalignedstars'));
  assert.match(a.desc,/1\/8 HP.*20% power.*30% chance/);
  assert.doesNotMatch(a.desc,/Grudge Pressure|Misaligned Stars/);
 });
 it('removes historical exclusions and passive-location reminders',()=>{for(const id of ['cursedkeepsake','reapersgrip','evergreen','scavenger','burningquake','dreaddominion','voidcommand'])assert(!/No field creation|comes from its passive|Does not double item|Does not prevent Defense drops|Does not raise Speed|Does not change Dark\/Fairy|No damage reduction or separate KO boost/.test(Dex.abilities.get(id).desc),id);});
 it('retains restrictions that define battle behavior',()=>{assert.match(Dex.abilities.get('ange').desc,/Substitute/);assert.match(Dex.abilities.get('skytyrant').desc,/Dragon and Flying attacks ignore positive defensive stages/);assert.match(Dex.abilities.get('scavenger').desc,/once|At most one/i);});
});
