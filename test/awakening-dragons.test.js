'use strict';
const assert = require('assert').strict;
const loadDex = require('./helpers/isolated-dex.cjs');
describe('Approved Awakening dragon client data', () => {
	const {Dex} = loadDex();
	it('shows all three Rightful Exalt components on regular Salamence', () => {
		assert.equal(Dex.species.get('Salamence').abilities.H, 'Rightful Exalt');
		assert.deepEqual([...Dex.species.get('Salamence').passives], ['moxie']);
		const effects = Dex.getAbilityEffects('rightfulexalt');
		assert(effects.has('serenegrace')); assert(effects.has('innerfocus'));
		assert(effects.has('windpower'));
		assert(/flinching/.test(Dex.abilities.get('rightfulexalt').desc));
	});
	it('shows Chimecho’s new pressure rewards without the former components', () => {
		for (const [id, retained, removed, reward] of [
			['windchime', 'armorize', 'punkrock', 'Heal Bell'],
			['hauntedchime', 'restorativechime', 'windpower', 'Light Screen and Mist'],
		]) {
			const effects = Dex.getAbilityEffects(id);
			assert(effects.has(retained));
			assert(!effects.has(removed));
			assert(Dex.abilities.get(id).desc.includes(reward));
		}
	});
	it('shows Free Flight as Moxie alone', () => {
		const effects = Dex.getPassiveAbilityEffects('freeflight');
		assert(!effects.has('windpower')); assert(effects.has('moxie'));
		assert(!/Wind Power/.test(Dex.abilities.get('freeflight').desc));
		assert(!/can switch despite/.test(Dex.abilities.get('freeflight').desc));
	});
	it('shows Sky Tyrant and preserves Hydreigon’s existing ability', () => {
		assert.equal(Dex.species.get('Salamence-Mega').abilities[0], 'Sky Tyrant');
		assert(Dex.getAbilityEffects('skytyrant').has('intimidate'));
		assert.match(Dex.abilities.get('skytyrant').desc, /Dragon and Flying attacks ignore positive defensive stages/);
		const forge = Dex.getAbilityEffects('heartofthefurnace');
		assert(!forge.has('magmaarmor'));
		assert(forge.has('flamebody'));
		assert.match(Dex.abilities.get('heartofthefurnace').desc, /Meltdown/);
		assert.match(Dex.abilities.get('skytyrant').desc, /Dragon and Flying attacks ignore positive defensive stages/);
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
