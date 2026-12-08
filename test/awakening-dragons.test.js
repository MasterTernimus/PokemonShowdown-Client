'use strict';
const assert = require('assert').strict;
const loadDex = require('./helpers/isolated-dex.cjs');
describe('Approved Awakening dragon client data', () => {
	const {Dex} = loadDex();
	it('shows Rightful Exalt and both components on regular Salamence', () => {
		assert.equal(Dex.species.get('Salamence').abilities.H, 'Rightful Exalt');
		const effects = Dex.getAbilityEffects('rightfulexalt');
		assert(effects.has('serenegrace')); assert(effects.has('innerfocus'));
		assert(/flinching/.test(Dex.abilities.get('rightfulexalt').desc));
	});
	it('shows Free Flight as Wind Power and Moxie, including passive component lookup', () => {
		const effects = Dex.getPassiveAbilityEffects('freeflight');
		assert(effects.has('windpower')); assert(effects.has('moxie'));
		assert(/Wind Power/.test(Dex.abilities.get('freeflight').desc));
		assert(!/can switch despite/.test(Dex.abilities.get('freeflight').desc));
	});
	it('shows Exalted Aether and preserves Hydreigon’s existing ability', () => {
		assert.equal(Dex.species.get('Salamence-Mega').abilities[0], 'Exalted Aether');
		assert(Dex.getAbilityEffects('exaltedaether').has('intimidate'));
		assert.match(Dex.abilities.get('exaltedaether').desc, /Jetstream Pressure/);
		const forge = Dex.getAbilityEffects('burningego');
		assert(forge.has('magmaarmor'));
		assert(!forge.has('flamebody'));
		assert.match(Dex.abilities.get('burningego').desc, /Forge Pressure/);
		assert.match(Dex.abilities.get('exaltedaether').desc, /Once per switch-in.*lowers its Speed/);
		assert.equal(Dex.species.get('Hydreigon').abilities.H, 'Dark Aura');
		assert.equal(Dex.species.get('Hydreigon-Mega').abilities[0], 'Expiration');
	});
	it('removes Salamence lunar moves from the teambuilder without removing them globally', () => {
		const table = require('../play.pokemonshowdown.com/data/teambuilder-tables').BattleTeambuilderTable;
		for (const id of ['salamence', 'salamencemega']) {
			assert(!table.learnsets[id]?.bloodmoon); assert(!table.learnsets[id]?.moongeistbeam);
		}
		assert(table.learnsets.lunala.moongeistbeam); assert(table.learnsets.ursalunabloodmoon.bloodmoon);
	});
});
