'use strict';
const assert = require('assert').strict;
require('./battle.test');
const before = require('./fixtures/passive-overlap-before.json');
describe('Passive component separation client parity', () => {
 for (const row of before) for (const slot of row.slots.filter(s => s.overlap.length)) {
  it(row.id + ' slot ' + slot.slot + ' separates selected and passive identities', () => {
   const species = Dex.species.get(row.id);
   if (row.id === 'watchog') {
    assert.deepEqual(species.passives, ['frisk']);
    assert.equal(species.abilities[1], 'Infiltrator');
    assert(!Dex.getAbilityEffects('infiltrator').has('frisk'));
    return;
   }
   if (row.id === 'dustox' && slot.slot === '0') {
    assert.deepEqual(species.passives, ['rivalry']);
    assert.equal(species.abilities[0], 'Night Forager');
    assert.deepEqual([...Dex.getAbilityEffects('nightforager')].sort(), ['nightforager']);
    assert(!species.passives.includes('shielddust'));
    assert(Dex.hasAbilityEffect(species, 'shielddust'));
    assert(Dex.getAbilityEffects('toxiccocoon').has('shielddust'));
    return;
   }
   for (const component of slot.overlap) {
    const starterGmax = {"charizardgmax":["blaze"],"cinderacegmax":["blaze"],"venusaurgmax":["overgrow"],"rillaboomgmax":["overgrow"],"blastoisegmax":["torrent"],"feraligatrgmax":["torrent"],"inteleongmax":["torrent"]};
    if (component === 'proficient' && species.isMega) {
     assert.deepEqual(species.passives, require('./fixtures/mega-approval-overlays').passives(row.id, []));
     assert(!Dex.hasAbilityEffect(species, 'proficient'));
     assert(!Dex.getAbilityEffects(species.abilities[slot.slot]).has('proficient'));
     continue;
    }
    if (component === 'proficient' && starterGmax[row.id]) {
     assert.deepEqual(species.passives, starterGmax[row.id]);assert(!Dex.hasAbilityEffect(species, 'proficient'));continue;
    }
    if (row.id === 'gliscor') { assert.deepEqual(species.passives,['poisonheal']); assert(!Dex.getAbilityEffects('venompincer').has('hypercutter')); continue; }
    if (row.id === 'pinsir') { assert.deepEqual(species.passives,['hypercutter']); assert.equal(species.abilities[0],'Siege Grip'); assert(!Dex.getAbilityEffects('siegegrip').has('hypercutter')); continue; }
    if (row.id === 'kingler') {
     assert.deepEqual(species.passives,['titanpincer']);
     assert(Dex.getAbilityEffects('titanpincer').has(component));
     assert(!Dex.getAbilityEffects(species.abilities[slot.slot]).has(component));
     continue;
    }
    if (row.id === 'fearow') {
     const passive = 'lancepoint';
     assert.deepEqual(species.passives,[passive]);
     assert.equal(Dex.abilities.get(species.abilities[slot.slot]).id,'powerdrill');
     assert(!Dex.getAbilityEffects(passive).has(component));
     continue;
    }
    const revised={weezing:{passive:'elevate',ability:'Aftermath'},weezinggalar:{passive:'elevate',ability:'Aftermath'},eelektross:{passive:'elevate',ability:'Motor Drive'},noctowl:{passive:'telepathy',ability:'Sky Fold'},masquerain:{passive:'prismskimmer',ability:'Magic Guard'},swalot:{passive:'accumulation',ability:'Cursed Body'},crawdaunt:{passive:'shellarmor',ability:'Siege Claw'},vespiquen:{passive:'royalhive',ability:'Witchbeast Tamer'}}[row.id];
    if(revised){assert.deepEqual(species.passives,[revised.passive]);assert.equal(species.abilities[row.id === 'vespiquen' ? 'S' : slot.slot],revised.ability);assert(!Dex.getAbilityDisplayComponents(revised.ability,Dex,species.passives).includes(revised.passive));continue;}
    assert(species.passives.includes(component));
    const activeId = Dex.abilities.get(species.abilities[slot.slot]).id;
    const excluded = Dex.getAbilityComponentExclusions(activeId, species.passives);
    const selectedHas = Dex.getAbilityEffects(activeId).has(component) && !excluded.includes(component);
    assert.equal(selectedHas, false);
    assert(Dex.hasAbilityEffect(species, component), 'passive remains searchable');
    assert(!Dex.getAbilityDisplayComponents(activeId, Dex, species.passives).includes(component));
   }
  });
 }
 for (const [id, passive, phrase] of [['venomheal','hypercutter','lower its Attack'],['venomveil','liquidooze','drain'],['elevate','levitate','Ground']]) {
  it(id + ' preserves the generic component and scopes the holder description', () => {
   const a = Dex.abilities.get(id);
   assert(Dex.getAbilityEffects(id).has(passive));
   assert(!Dex.getAbilityComponentExclusions(id, []).includes(passive));
   assert(Dex.getAbilityComponentExclusions(id, [passive]).includes(passive));
   assert.equal(Dex.getAbilityDisplayDetails(a, []).desc, a.desc);
   assert(!Dex.getAbilityDisplayDetails(a, [passive]).desc.includes(phrase));
   assert.notEqual(Dex.getAbilityDisplayDetails(a, [passive]).desc, a.desc);
  });
 }
 it('keeps base/shared Proficient and pruned Includes while Scale Shelter describes Overcoat', () => {
  for (const id of ['pollenbloom','unboundblaze','proficient']) assert.equal(Dex.getAbilityEffects(id).has('proficient'),id==='proficient');
  for (const id of ['toxicbloom','atrocity','tidaljaw']) assert(!Dex.getAbilityEffects(id).has('proficient'));
  assert.deepEqual(Dex.getAbilityDisplayComponents('scaleshelter'), ['overcoat']);
  assert.equal(Dex.abilities.get('scaleshelter').shortDesc, 'Overcoat. Ignores entry hazards. Foes cannot lower its accuracy.');
 });
 it('uses actual passive Levitate after suppression but removed borrowed immunity stays gone', () => {
  const battle = new Battle({debug:true,log:['|init|battle','|gen|9','|gametype|singles','|switch|p1a: Mew|Mew, L100|100/100','|switch|p2a: Mew|Mew, L100|100/100']});
  try {
   const p = battle.p1.active[0];
   for (const ability of ['Solar Idol','Lunar Idol','Temple Chime','Void Drift']) {
    const own = {speciesForme:'Mew',ability,baseAbility:ability,passives:[],item:''};
    assert.equal(p.isGrounded(own), true, ability);
    own.passives=['levitate']; p.volatiles.gastroacid=['gastroacid'];
    assert.equal(p.isGrounded(own), false, ability + ' passive');
    p.volatiles.smackdown=['smackdown']; assert.equal(p.isGrounded(own), true);
    delete p.volatiles.smackdown; delete p.volatiles.gastroacid;
   }
  } finally {battle.destroy();}
 });
});
