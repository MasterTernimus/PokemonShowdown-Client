'use strict';
const assert=require('assert').strict;
require('./battle.test');
describe('Approved Ultra Instinct and Inferno Ascendant presentation',()=>{
 for(const id of ['hitmonlee','infernape','sawk','lycanroc'])it(id+' shows Ultra Instinct in its assigned slot',()=>{
  const s=Dex.species.get(id);if (id === 'lycanroc') assert.deepEqual(s.passives, ['ultrainstinct']);
  else assert(Object.values(s.abilities).includes('Ultra Instinct'));
  assert(s.passives.length);
  const text=Dex.getAbilityDisplayDetails(Dex.abilities.get('ultrainstinct'),s.passives,id).desc;
  for(const phrase of ['30%','35%','40%','1/16','1/8','queued to move'])assert(text.includes(phrase),phrase);
 });
 it('Mega Infernape displays two selected components with Ultra Instinct as its passive',()=>{
  const s=Dex.species.get('infernapemega');assert.deepEqual(s.passives,['ultrainstinct']);assert.deepEqual(s.abilities,{0:'Inferno Ascendant'});
  const parts=Dex.getAbilityDisplayComponents('burningspirit',Dex,s.passives,s.id);
  assert.deepEqual(parts,['magmaarmor','flamebody']);
  const effects=Dex.getAbilityEffects('burningspirit');for(const id of ['magmaarmor','flamebody'])assert(effects.has(id),id);
  for(const id of ['opportunist','selfsufficient','proficient','innerfocus','ultrainstinct','ironfist','battlefervor'])assert(!effects.has(id),id);
  const text=Dex.getAbilityDisplayDetails(Dex.abilities.get('burningspirit'),s.passives,s.id).desc;assert(!text.includes('Opportunist'));assert(!parts.includes('proficient'));
 });
 it('shows accuracy protection and removes Mold Breaker from Ultra Instinct and its composites', () => {
  const ability = Dex.abilities.get('ultrainstinct');
  assert.match(ability.desc, /foes cannot lower .*accuracy/i);
  assert.match(ability.desc, /Ultra Ego cannot bypass active Ultra Instinct/i);
  for (const id of ['ultrainstinct', 'twilightinstinct', 'auraprecision', 'insight']) {
   const effects = Dex.getAbilityEffects(id);
   assert(effects.has('innerfocus'), id);
   assert(!effects.has('moldbreaker'), id);
  }
 });
 it('Relentless Hunt explains the single Cold Eclipse bonus and raised priority threshold',()=>{
  const text=Dex.abilities.get('relentlesshunt').desc;assert(/up to 70 on Cold Eclipse/.test(text));assert(text.includes('Priority-boosted attacks'));
 });
});

describe('Ultra rivalry descriptions',()=>{
 for(const id of ["ultrainstinct","ultraego","perfectego","unleashedego"])it(id+' describes the approved rivalry',()=>{
 const a=Dex.abilities.get(id);assert(a.desc.includes('40%'),id);assert(a.desc.includes('negative Attack'),id);
 });
});

describe('Ultra Ego combat-turn descriptions', () => {
 for (const id of ['ultraego', 'perfectego', 'unleashedego']) {
  it(id + ' describes separate incoming-hit boosts and once-per-turn combat healing', () => {
   const ability = Dex.abilities.get(id);
   const texts = [ability.desc];
   if (id === 'perfectego') texts.push(Dex.getAbilityDisplayDetails(ability, ['noguard']).desc);
   for (const text of texts) {
    assert.match(text, /skip the next turn/i);
    assert.match(text, /survive a direct hit from a foe/i);
    assert.match(text, /gain \+1 Attack and Sp\. Atk/i);
    assert.match(text, /once per turn, heal 1\/16 max HP after dealing direct damage to a foe/i);
    assert.match(text, /first hit survived per entry/i);
    assert.match(text, /up to \+2 each/i);
    assert.doesNotMatch(text, /first and every other opposing attack/i);
   }
  });
 }
});
