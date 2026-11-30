'use strict';
const assert = require('assert').strict;
require('./battle.test');
describe('Combat sequence ability data', () => {
	it('describes the revised momentum and frost rules', () => {
		assert.match(Dex.abilities.get('frameperfect').desc, /Changing attacks, misses and blocked attacks preserve momentum/);
		const frost = Dex.abilities.get('purifyingfrost').desc;
		assert.match(frost, /half damage from Fire/); assert.match(frost, /3 turns of Safeguard/);
		assert.match(frost, /Immune to major status/); assert(!/cures.*allies|5 turns/.test(frost));
	});
	it('shows Mega Dusknoir with Pressure and the current Stars recovery amounts', () => {
		assert.deepEqual([...Dex.species.get('dusknoirmega').passives], ['pressure']);
		assert.deepEqual([...Dex.getAbilityEffects('reapersgrip')].sort(), ['anticipation', 'misalignedstars', 'reapersgrip']);
		for (const id of ['misalignedstars', 'reapersgrip']) {
			const desc = Dex.abilities.get(id).desc;
			assert.match(desc, /half damage and heals 1\/4/);
			assert.match(desc, /heals 1\/8 instead/);
			assert.match(desc, /status move is blocked without healing/);
		}
	});
	it('shows the approved ability slots and passives', () => {
		for (const [id, slot, name] of [['lucario', 1, 'Convergence'], ['metagross', 0, 'Convergence'],
			['bronzong', 'H', 'Misaligned Stars'], ['bronzong', 'S', 'Reflector'], ['claydol', 0, 'Misaligned Stars'],
			['dusknoir', 1, 'Misaligned Stars'], ['mienshao', 0, 'Frame Perfect'], ['ninjask', 1, 'Frame Perfect']]) {
			assert.equal(Dex.species.get(id).abilities[slot], name, id);
		}
		assert.deepEqual(Dex.species.get('accelgor').passives, ['frameperfect']);
		assert.deepEqual(Dex.species.get('metagross').passives, ['clearbody']);
	});
	it('keeps nested components correct and publishes concise current descriptions', () => {
		const insight = [...Dex.getAbilityEffects('insight')];
		assert(insight.includes('ultrainstinct')); assert(insight.includes('convergence')); assert(insight.includes('keeneye')); assert(insight.includes('innerfocus'));
		assert(!insight.includes('telepathy'));
		assert([...Dex.getAbilityEffects('coldlogic')].includes('convergence'));
		assert([...Dex.getAbilityEffects('misalignedstars')].includes('anticipation'));
		assert([...Dex.getAbilityEffects('frameperfect')].includes('innerfocus'));
		for (const id of ['convergence', 'misalignedstars', 'frameperfect']) {
			assert(Dex.abilities.get(id).exists); assert(Dex.abilities.get(id).shortDesc.length < 150);
		}
		assert.match(Dex.abilities.get('coldlogic').desc, /physical and a special/);
	});
});
