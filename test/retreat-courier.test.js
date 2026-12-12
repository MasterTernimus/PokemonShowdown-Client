'use strict';const assert=require('assert').strict;require('./battle.test');describe('Retreat and Courier metadata',()=>{it('has exact slots and identities',()=>{assert.deepEqual(Dex.species.get('golisopod').abilities,{0:'Tactical Retreat',1:'Tough Claws',H:'Shell Armor'});assert.deepEqual(Dex.species.get('pelipper').abilities,{0:'Accumulation',1:'Drizzle',H:'Rain Courier'});assert(Dex.getAbilityEffects('raincourier').has('raindish'));assert(!Dex.getAbilityEffects('tacticalretreat').has('emergencyexit'));});it('has full and short explanations',()=>{for(const id of ['tacticalretreat','raincourier']){assert(Dex.abilities.get(id).desc);assert(Dex.abilities.get(id).shortDesc);}assert.match(Dex.abilities.get('raincourier').desc,/Failed Tailwind/);assert.match(Dex.abilities.get('tacticalretreat').desc,/attack is prevented/);});});
describe('Battle and teambuilder passive slots', () => {
	for (const [species, passive, slot, ability] of [
		['pelipper', 'hydration', '1', 'Drizzle'],
		['tangrowth', 'chlorophyll', '0', 'Regenerator'],
		['golisopod', 'innerfocus', '1', 'Tough Claws'],
	]) {
		it(species + ' shows its passive separately from its selectable ability', () => {
			const entry = Dex.species.get(species);
			assert.deepEqual(entry.passives, [passive]);
			assert.equal(entry.abilities[slot], ability);
			assert(!Object.values(entry.abilities).some(name => toID(name) === passive));
		});
	}
});
