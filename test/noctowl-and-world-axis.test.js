'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
require('./battle.test');
const {BattleTooltips, ModifiableValue} = new Function(fs.readFileSync(
	path.join(__dirname, '../play.pokemonshowdown.com/js/battle-tooltips.js'), 'utf8'
) + '\nreturn {BattleTooltips,ModifiableValue};')();

describe('Noctowl conversions and World Axis move previews', () => {
	const tables = ['BattleFieldMoveRules', 'BattleFieldRules', 'BattleNaturePowerMoves', 'BattleFieldTooltips'];
	let battle, previous;
	before(() => {
		previous = tables.map(key => global[key]);
		for (const name of ['battle-field-rules', 'battle-field-tooltips']) {
			new Function(fs.readFileSync(path.join(__dirname, '../play.pokemonshowdown.com/js/' + name + '.js'), 'utf8'))();
		}
	});
	after(() => tables.forEach((key, i) => {
		if (previous[i] === undefined) delete global[key];
		else global[key] = previous[i];
	}));
	afterEach(() => battle.destroy());
	function preview(species, ability, move, field) {
		battle = new Battle({debug: true, log: [
			'|init|battle', '|gen|9', '|gametype|singles',
			'|switch|p1a: Owl|' + species + ', L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100',
		]});
		const p = battle.p1.active[0], foe = battle.p2.active[0];
		p.ability = p.baseAbility = ability;
		const own = {speciesForme: species, ability, baseAbility: ability, passives: Dex.species.get(species).passives, item: '',
			hp: 100, maxhp: 100, level: 100, status: '', stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
		if (field) battle.addPseudoWeather(field, 5);
		const tips = new BattleTooltips(battle);
		const m = Dex.moves.get(move);
		const [type] = tips.getMoveType(m, new ModifiableValue(battle, p, own), undefined, undefined, foe);
		const v = new ModifiableValue(battle, p, own);
		tips.getMoveBasePower(m, type, v, foe);
		return [type, v.value, v.comment.join(' ')];
	}
	for (const [species, ability] of [['Noctowl', 'Duskilate'], ['Noctowl-Mega', 'Sacred Power']]) {
		for (const [field, type, factor] of [['', 'Dark', 1.3], ['New World Terrain', 'Dark', 2.25], ['Holy Terrain', 'Fairy', 2.25]]) {
			it(species + ' on ' + (field || 'neutral ground'), () => {
				const [shown, bp, text] = preview(species, ability, 'hypervoice', field);
				assert.equal(shown, type);
				const expected = 90 * factor;
				assert(Math.abs(bp - expected) < 0.01, bp + ' vs ' + expected + text);
				assert.match(text, /Duskilate/);
			});
		}
		it(species + ' does not convert Weather Ball', () => {
			assert(!preview(species, ability, 'weatherball', '')[2].includes('Duskilate'));
		});
	}
	for (const [move, multiplier] of [['ironhead', 1.2], ['brickbreak', 1.2], ['tackle', 1]]) {
		it('previews Mega Falinks ' + move, () => {
			const [, bp] = preview('Falinks-Mega', 'Phalanx Form', move, '');
			assert.equal(bp, Dex.moves.get(move).basePower * multiplier);
		});
	}
	it('does not double dip on Psybeam', () => {
		const [, bp] = preview('Claydol-Mega', 'World Axis', 'psybeam', 'Wonder Room');
		assert.equal(bp, Dex.moves.get('psybeam').basePower * 1.3);
	});
	it('applies the room boost on Psychic', () => {
		assert.equal(preview('Claydol-Mega', 'World Axis', 'psychic', 'Wonder Room')[1], 117);
	});
});
