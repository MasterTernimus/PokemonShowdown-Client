'use strict';
const assert=require('assert').strict;
require('./battle.test');
describe('Approved eight-species client parity',()=>{
 for(const [id,passive]of [['wigglytuff','friendguard'],['lurantis','solarmimicry'],['spiritomb','mourningvessel'],['dewgong','polarrest'],['walrein','glacierbreaker'],['roserade','beguilingbouquet'],['roserademega','beguilingbouquet'],['scolipede','venombrood'],['scolipedeazzy','venombrood']])it(id+' shows the approved passive',()=>assert.deepEqual(Dex.species.get(id).passives,[passive]));
 it('separates Mourning Vessel from Bound Spirits',()=>{assert.deepEqual(Dex.getAbilityDisplayComponents('mourningvessel'),[]);assert(Dex.getAbilityEffects('boundspirits').has('magicguard'));assert(Dex.getAbilityEffects('boundspirits').has('prankster'));});
 it('removes Self Sufficient from Perfect Apple',()=>assert(!Dex.getAbilityEffects('perfectapple').has('selfsufficient')));
 it('preserves selected kit components',()=>{for(const [ability,parts]of Object.entries({reinflate:['punkrock'],perfectapple:['purepower','angershell'],polarrest:['earlybird','icebody'],glacierbreaker:['moldbreaker'],deepchill:['oblivious','intimidate'],venomspurs:['corrosion'],lastbrood:['swarm']}))for(const part of parts)assert(Dex.getAbilityEffects(ability).has(part),ability+':'+part);});
 it('limits Canopy Performer and the new passives to approved forms',()=>{assert.equal(Dex.species.get('decidueye').abilities.H,'Canopy Performer');assert.equal(Dex.species.get('decidueyehisui').abilities.H,'Canopy Performer');for(const id of ['decidueyealt','decidueyehisuialt'])assert.equal(Dex.species.get(id).abilities.H,'Canopy Performer');assert.equal(Dex.species.get('decidueyealt').abilities[1],'Silent Flight');assert.deepEqual(Dex.species.get('scolipedemega').passives,['shellarmor']);assert(!Dex.species.get('roseradeaevian').passives.includes('beguilingbouquet'));});
});
