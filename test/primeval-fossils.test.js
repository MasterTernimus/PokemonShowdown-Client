const assert = require('assert').strict;
const loadDex = require('./helpers/isolated-dex.cjs');

describe('Primeval fossil pair and Payback client data', () => {
	const {Dex} = loadDex();
	it('shows Rock/Steel Rampardos with Primeval Skull instead of Steelworker', () => {
		const species = Dex.species.get('Rampardos');
		assert.deepEqual([...species.types], ['Rock', 'Steel']);
		assert.deepEqual({...species.abilities}, {0: 'Relic Impact', 1: 'Mold Breaker', H: 'Primeval Skull'});
		assert.deepEqual([...species.passives], ['relicarmor']);
		assert.equal(Dex.abilities.get('Primeval Skull').name, 'Primeval Skull');
		assert(Dex.getAbilityEffects('primevalskull').has('rockhead'));
		assert(!Dex.getAbilityEffects('primevalskull').has('secondwind'));
		assert(/physical Rock moves ignore the target's positive Defense stages/.test(Dex.abilities.get('primevalskull').desc));
		assert(!/surviv|1 HP/.test(Dex.abilities.get('primevalskull').desc));
	});
	it('shows the exact 530-BST Bastiodon spread and matching Shield ability', () => {
		const species = Dex.species.get('Bastiodon');
		assert.deepEqual({...species.baseStats}, {hp: 80, atk: 65, def: 168, spa: 49, spd: 138, spe: 30});
		assert.equal(species.bst, 530);
		assert.deepEqual({...species.abilities}, {0: 'Relic Wall', 1: 'Rampart Watch', H: 'Primeval Shield', S: 'Hold the Line'});
		assert.deepEqual([...species.passives], ['relicarmor']);
		assert(/half the actual HP damage/.test(Dex.abilities.get('primevalshield').desc));
		assert(!Dex.getAbilityEffects('primevalshield').has('rockhead'));
		assert(!Dex.getAbilityEffects('primevalshield').has('magicguard'));
	});
	it('matches Deluge stats and descriptions while preserving Payback as Dark', () => {
		for (const name of ['Deluge', 'Revenge', 'Avalanche', 'Payback']) {
			const move = Dex.moves.get(name);
			assert.equal(move.basePower, 80);
			assert.equal(move.priority, -4);
			assert.equal(move.critRatio, 2);
			assert.match(move.shortDesc, /120 if the target hurt/);
			assert.match(move.desc, /80 to 120/);
		}
		const move = Dex.moves.get('Payback'), deluge = Dex.moves.get('Deluge');
		for (const key of ['basePower', 'accuracy', 'priority', 'pp', 'category', 'critRatio']) assert.equal(move[key], deluge[key], key);
		assert.equal(move.type, 'Dark'); assert.equal(move.basePower, 80); assert.equal(move.priority, -4);
		assert.equal(move.desc, deluge.desc); assert.equal(move.shortDesc, deluge.shortDesc);
	});
	it('does not publish the discarded Adamant names or change the original Second Wind', () => {
		assert(!Dex.abilities.get('Adamant Skull').exists);
		assert(!Dex.abilities.get('Adamant Shield').exists);
		assert(/50%/.test(Dex.abilities.get('Second Wind').shortDesc));
	});
});

describe('Galar fossil ability options', () => {
	const {Dex} = loadDex();
	it('publishes the new Relic Mishap effects and specialty slots', () => {
		const effects = Dex.getAbilityEffects('relicmishap');
		for (const part of ['waterabsorb', 'voltabsorb', 'overcoat']) assert(effects.has(part), part);
		assert(!effects.has('selfsufficient'));
		assert.match(Dex.abilities.get('relicmishap').shortDesc, /Overcoat/);
		for (const [id, name] of [
			['dracozolt', 'Relic Surge'], ['arctozolt', 'Relic Chill'],
			['dracovish', 'Relic Fang'], ['arctovish', 'Relic Floe'],
		]) {
			const p = Dex.species.get(id);
			assert.deepEqual([...p.passives], ['relicarmor']);
			assert.equal(p.abilities[0], 'Relic Mishap');
			assert.equal(p.abilities[1], name);
			assert(Dex.abilities.get(name).exists);
		}
	});
});

describe('Relic Armor and Banette', () => {
	const {Dex} = loadDex();
	it('previews Ancient Power only for passive holders', () => {
		const move = Dex.moves.get('ancientpower');
		for (const [species, category] of [
			['Rampardos', 'Physical'], ['Omastar', 'Special'], ['Dracovish', 'Physical'], ['Archeops', 'Special'],
		]) {
			assert.equal(Dex.getTeambuilderMoveCategory(move, {species}), category, species);
		}
	});
	it('shows Bloodstained Smile once on base and in Cursed Armament', () => {
		assert.deepEqual({...Dex.species.get('banette').abilities}, {
			0: 'Insomnia', 1: 'Infiltrator', H: 'Bloodstained Smile', S: 'Patchwork Heart',
		});
		assert(!Dex.getAbilityEffects('cursedmarionette').has('bloodstainedsmile'));
		assert(Dex.getAbilityEffects('cursedmarionette').has('patchworkheart'));
		assert(Dex.getAbilityEffects('cursedarmament').has('bloodstainedsmile'));
	});
});

describe('Fossil and Mega ability changes', () => {
	const {Dex} = loadDex();
	for (const [id, name, effects] of [
		['aerodactylmega', 'Relic Apex', ['relicwing', 'windrider', 'toughclaws']],
		['tyrantrummega', 'Tyrant Domain', ['reliccrown', 'strongjaw', 'supremeoverlord', 'rockhead']],
		['aurorusmega', 'Aurora Domain', ['relicveil', 'frozenpromise', 'refrigerate']],
		['haxorusmega', "Hegemon's Will", ['ragingstorm', 'unnerve']],
	]) {
		it(id + ' displays the current composite and components', () => {
			const species = Dex.species.get(id);
			assert.equal(species.abilities[0], name);
			const active = Dex.getAbilityEffects(Dex.abilities.get(name).id);
			for (const effect of effects) assert(active.has(effect), effect);
			if (id === 'haxorusmega') {
				assert(active.has('supremeoverlord'));
				assert.equal(species.baseStats.atk, 160);
				assert.equal(species.baseStats.spa, 95);
				assert.equal(species.bst, 670);
			}
		});
	}
	it('shows the last-ally reset and both Haxorus effects without old stat rewards', () => {
		assert.match(Dex.abilities.get('supremeoverlord').desc, /restore 1\/4 max HP once/);
		assert.doesNotMatch(Dex.abilities.get('supremeoverlord').desc, /clear negative|indirect damage|\+1 Attack/);
		assert.match(Dex.abilities.get('hegemonswill').shortDesc, /Raging Storm .*Unnerve .*Supreme Overlord/);
		assert(!Dex.getAbilityEffects('twincrests').has('rivalry'));
	});
	it('preserves the two Primeval choices alongside their new Relic options', () => {
		const cradily = Dex.species.get('cradily'), armaldo = Dex.species.get('armaldo');
		assert.equal(cradily.abilities[1], 'Relic Root');
		assert.equal(cradily.abilities.H, 'Primeval Hunger');
		assert.equal(armaldo.abilities[0], 'Relic Claw');
		assert.equal(armaldo.abilities.H, 'Primeval Hunt');
	});
});
