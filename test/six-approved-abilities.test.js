'use strict';
const assert=require('assert').strict;require('./battle.test');
describe('Six approved ability revision metadata',()=>{
 for(const [species,slot,id,component] of [['greninja','0','liquidarsenal','technician'],['chesnaught','H','knightsreprisal','bulletproof'],['ninetalesalola','H','voidsanctum','snowwarning'],['raichu','0','chargedtail','static'],['meowscarada','0','falsebouquet','prankster']])it(species+' has approved distribution and component identity',()=>{const a=Dex.abilities.get(id);assert.equal(Dex.species.get(species).abilities[slot],species==='raichu'?'Thunder God':a.name);if (['chargedtail','invisiblewall','baitedbloom'].includes(id) && ['static','soundproof','stickyhold'].includes(component)) {assert(Dex.species.get(species).passives.includes(species==='raichu'?'chargedtail':component));assert(!Dex.getAbilityEffects(id).has(component));} else assert(Dex.getAbilityEffects(id).has(component));assert(a.desc.length>50);assert(a.shortDesc.length<150);});
 it('keeps Magician searchable alongside Masquerade Bloom’s Prankster component', () => {
  const effects = Dex.getAbilityEffects('falsebouquet');
  assert(effects.has('magician'));
  assert(effects.has('prankster'));
 });
 it('preserves confirmed Battle Bond event slots',()=>{for(const id of ['greninja','garchomp']){assert.equal(Dex.species.get(id).abilities.S,'Battle Bond');assert.notEqual(Dex.species.get(id).abilities.H,'Battle Bond');}assert.equal(Dex.species.get('garchomp').abilities[1],'Supreme Overlord');assert.equal(Dex.species.get('greninja').abilities[1],'Protean');});
});
