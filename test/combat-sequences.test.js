'use strict';
const assert = require('assert').strict;
require('./battle.test');
describe('Combat sequence ability data', () => {
	it('shows current Speed separately from the next turn’s frames and clears a shattered frame', () => {
		const {BattleTooltips} = new Function(require('fs').readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js', 'utf8') +
			'\nreturn {BattleTooltips};')();
		const battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles', '|start',
			'|switch|p1a: Mienshao|Mienshao, L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100', '|turn|2',
			'|-start|p1a: Mienshao|Projection 16|[speedframes] 8|[silent]']});
		battle.seekTurn(Infinity);
		const p = battle.p1.active[0];
		const stats = {speciesForme: 'Mienshao', ability: 'Frame Perfect', item: '', hp: 100, maxhp: 100, level: 100,
			stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
		const speed = () => new BattleTooltips(battle).calculateModifiedStats(p, stats).spe;
		assert.equal(speed(), 116);
		battle.add('|turn|3');
		battle.seekTurn(Infinity);
		assert.equal(speed(), 132);
		battle.add('|-start|p1a: Mienshao|Freeze Frame|[silent]');
		battle.seekTurn(Infinity);
		assert.equal(speed(), 66);
		battle.add('|-end|p1a: Mienshao|Freeze Frame|[silent]');
		battle.seekTurn(Infinity);
		assert.equal(speed(), 132);
		battle.destroy();
	});
	it('describes the revised momentum and frost rules', () => {
		assert.match(Dex.abilities.get('frameperfect').desc, /Changing attacks, misses and blocked attacks preserve momentum/);
		assert.match(Dex.abilities.get('frameperfect').desc, /24 frames/);
		assert.match(Dex.abilities.get('frameperfect').desc, /25% more damage/);
		const frost = Dex.abilities.get('purifyingfrost').desc;
		assert.match(frost, /half damage from Fire/); assert.match(frost, /3 turns of Safeguard/);
		assert.match(frost, /Immune to major status/); assert(!/cures.*allies|5 turns/.test(frost));
	});
	it('shows Mega Dusknoir with Pressure and the current Stars recovery amounts', () => {
		assert.deepEqual([...Dex.species.get('dusknoirmega').passives], ['pressure']);
		assert.deepEqual([...Dex.getAbilityEffects('reapersgrip')].sort(), ['anticipation', 'cursedbody', 'cursedcollection', 'misalignedstars', 'reapersgrip']);
		for (const id of ['misalignedstars', 'reapersgrip']) {
			const desc = Dex.abilities.get(id).desc;
			assert.match(desc, /half damage and heals 1\/4/);
			assert.match(desc, /heals 1\/8 instead/);
			assert.match(desc, /New World reduces repeat damage to 1\/3/);
			assert.match(desc, /Starlight Arena increases healing to 1\/3, or 1\/6 on re-entry/);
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
