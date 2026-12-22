'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./battle.test');
global.BattleMovedex = require('../play.pokemonshowdown.com/data/moves.js').BattleMovedex;
require('../play.pokemonshowdown.com/js/battle-field-rules.js');
require('../play.pokemonshowdown.com/js/battle-field-tooltips.js');
const BattleTooltips = new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js', 'utf8') +
	'\nreturn BattleTooltips;')();

describe('Flower Garden signature move power previews', () => {
	let battle;
	afterEach(() => battle.destroy());
	for (const [species, attack, other, gmax] of [
		['Venusaur', 'wisteriamaelstrom', 'gigadrain', 'gmaxvinelash'],
		['Butterfree', 'swarmsnare', 'strugglebug', 'gmaxbefuddle'],
	]) {
		it('uses the selected source for ' + gmax + ' and updates on stage changes', () => {
			battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles',
				'|switch|p1a: Test|' + species + '-Gmax, L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100']});
			const tips = new BattleTooltips(battle);
			const own = {speciesForme: species + '-Gmax', ability: 'No Ability', item: '', hp: 100, maxhp: 100,
				passives: [], level: 100, stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
			function power(id, max) {
				const html = tips.showMoveTooltip(Dex.moves.get(id), max ? 'maxmove' : 'move', battle.p1.active[0],
					own, max ? Dex.moves.get(gmax) : undefined);
				if (max) assert(html.includes(Dex.moves.get(gmax).name), html);
				return Number(html.match(/Base power: ([\d.]+)/)?.[1]);
			}
			battle.pseudoWeather = [['Flower Garden 5', 0, 0]];
			const swarm = attack === 'swarmsnare';
			assert.equal(power(attack, false), swarm ? 175 : 210);
			assert.equal(power(attack, true), swarm ? 300 : 360);
			assert.equal(power(other, true), Dex.moves.get(other).maxMove.basePower * 2);
			battle.pseudoWeather = [['Flower Garden 4', 0, 0]];
			assert.equal(power(attack, true), swarm ? 300 : 270);
			battle.pseudoWeather = [['Flower Garden 1', 0, 0]];
			assert.equal(power(attack, true), 132);
			battle.pseudoWeather = [];
			assert.equal(power(attack, true), 120);
		});
	}
});
