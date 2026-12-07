'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
require('./battle.test');
const {BattleTooltips, ModifiableValue} = new Function(fs.readFileSync(
	path.join(__dirname, '../play.pokemonshowdown.com/js/battle-tooltips.js'), 'utf8') +
	'\nreturn {BattleTooltips, ModifiableValue};')();
describe('Approved signature client parity', () => {
	it('exposes approved base slots, stats, components and the punch flag', () => {
		assert.deepEqual(Dex.species.get('grafaiai').abilities, {0: 'Unburden', 1: 'Toxic Signature', H: 'Sticky Hold'});
		assert.deepEqual(Dex.species.get('klefki').abilities, {0: 'Adhesive Armor', 1: 'Master Key', H: 'Magician'});
		assert.equal(Dex.species.get('magcargo').bst, 540);
		for (const id of ['charizardmegax', 'charizardmegaxalt']) {
			assert.equal(Dex.species.get(id).baseStats.atk, 130);
			assert.equal(Dex.species.get(id).baseStats.spa, 131);
		}
		assert(!Dex.getAbilityEffects('atrocity').has('toughclaws'));assert(!Dex.getAbilityEffects('atrocity').has('fireward'));
		for (const id of ['dragonize', 'berserk', 'magmaarmor']) assert(Dex.getAbilityEffects('atrocity').has(id));
		assert(!Dex.getAbilityEffects('unboundblaze').has('magmaarmor'));
		assert(!Dex.getAbilityEffects('atrocity').has('unnerve'));
		assert.match(Dex.abilities.get('atrocity').desc, /higher Attack or Sp\. Atk rises by 1 on entry and by 2/);
		assert(!Dex.getAbilityEffects('sunsovereign').has('intimidate'));
		assert(!Dex.getAbilityEffects('atrocity').has('levitate'));
		for (const id of ['keeneye', 'ultraego']) assert(Dex.getAbilityEffects('duskdrive').has(id));
		for (const id of ['battlefervor', 'precision']) assert(!Dex.getAbilityEffects('duskdrive').has(id));
		assert.equal(Dex.moves.get('doubleshock').flags.punch, 1);
		assert.match(Dex.abilities.get('gravehunger').desc, /1\/8 max HP per turn/);
	});
	it('previews Frozen Feast, Atrocity contact power and Rimebreaker conversion without double counting', () => {
		const battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles',
			'|switch|p1a: Mew|Mew, L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100']});
		const pokemon = battle.p1.active[0];
		const own = {speciesForme: 'Mew', ability: 'Frozen Feast', baseAbility: 'Frozen Feast', item: '', hp: 100,
			maxhp: 100, level: 100, status: '', stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
		const tips = new BattleTooltips(battle);
		try {
			for (const [ability, id, multiplier] of [
				['Frozen Feast', 'bite', 1.5], ['Atrocity', 'tackle', 1.2], ['Atrocity', 'dragonrush', 1],
				['Atrocity', 'flamethrower', 1],
			]) {
				own.ability = ability; own.baseAbility = ability;
				const move = Dex.moves.get(id);
				const type = () => tips.getMoveType(move, new ModifiableValue(battle, pokemon, own))[0];
				if (id === 'tackle') assert.equal(type(), 'Dragon');
				const value = () => tips.getMoveBasePower(move, type(),
					new ModifiableValue(battle, pokemon, own), battle.p2.active[0]).value;
				assert(Math.abs(value() - move.basePower * multiplier) < 1e-9);
				if (ability !== 'Atrocity') {pokemon.volatiles.gastroacid = ['gastroacid']; assert.equal(value(), move.basePower);} else {assert(!Dex.abilities.get('atrocity').flags.cantsuppress);}
				delete pokemon.volatiles.gastroacid;
			}
			own.ability = 'Rimebreaker'; own.baseAbility = 'Rimebreaker';
			assert.equal(tips.getMoveType(Dex.moves.get('tackle'), new ModifiableValue(battle, pokemon, own))[0], 'Ice');
			assert.equal(tips.getMoveBasePower(Dex.moves.get('icebeam'), 'Ice',
				new ModifiableValue(battle, pokemon, own), battle.p2.active[0]).value, Dex.moves.get('icebeam').basePower);
		} finally {
			battle.destroy();
		}
	});
});
