'use strict';const assert=require('assert').strict;require('./battle.test');
describe('Approved Gmax and charge/status metadata',()=>{
 for(const[id,component,removed]of [['wickedsnare','intimidate',['stakeout','tanglinghair']],['sweetsanctuary','stamina',['ripen','sweetveil','aromaveil','pastelveil']]])it(id+' exposes its new full component',()=>{const effects=Dex.getAbilityEffects(id);assert(effects.has(component));for(const old of removed)assert(!effects.has(old));});
 it('shows raid benefits only on native G-Max abilities, including both Meowth choices', () => {
  for (const [species, ability, role] of [
   ['Meowth-Gmax', 'Technician', 'breach'], ['Meowth-Gmax', 'Unnerve', 'breach'],
   ['Charizard-Gmax', 'Blazing Crown', 'assault'], ['Blastoise-Gmax', 'Tidal Crown', 'bulwark'],
   ['Lapras-Aevian-Gmax', 'Crystal Resonance', 'rally'],
  ]) {
   const details = Dex.getAbilityDisplayDetails(Dex.abilities.get(ability), [], species);
   assert(details.desc.includes('Raid ' + role));
   assert(details.desc.includes('direct Z-hit'));
  }
  assert(!Dex.getAbilityDisplayDetails(Dex.abilities.get('Technician'), [], 'Meowth').desc.includes('Raid'));
  assert(!Dex.getAbilityDisplayDetails(Dex.abilities.get('Drizzle'), [], 'Meowth-Gmax').desc.includes('Raid'));
 });
 it('preserves Gmax species passives',()=>{for(const id of ['grimmsnarlgmax','grimmsnarlgmaxazzy'])assert.deepEqual(Dex.species.get(id).passives,['prankster']);assert.deepEqual(Dex.species.get('alcremiegmax').passives,['friendguard']);});
 it('describes Omen per-recipient switch reset and independent skips',()=>{const desc=Dex.abilities.get('voidomen').desc;assert(desc.includes('Each Pokemon skips one charge turn per switch-in'));assert(desc.includes('shared with Lunar Orbit'));});
 it('describes Requiem without automatic Perish or faint healing',()=>{const desc=Dex.abilities.get('requiem').desc;assert(!/automatically.*Perish Song|heals?.*foes faint/.test(desc));assert(desc.includes('32.5% less'));});
});
