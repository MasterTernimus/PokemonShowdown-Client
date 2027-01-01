'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./battle.test');
global.BattleMovedex = require('../play.pokemonshowdown.com/data/moves.js').BattleMovedex;
require('../play.pokemonshowdown.com/js/battle-field-rules.js');
require('../play.pokemonshowdown.com/js/battle-field-tooltips.js');
const BattleTooltips = new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js', 'utf8') +
	'\nreturn BattleTooltips;')();

describe('Royal Scales and Sin ability previews', () => {
	it('shows the actual active ability components and new effects', () => {
		for (const id of ['prismscale', 'royalscales']) {
			for (const effect of ['friendguard', 'swiftswim', 'mutableflesh']) {
				assert(Dex.getAbilityEffects(id).has(effect), id + ' ' + effect);
			}
		}
		assert(Dex.getAbilityEffects('royalscales').has('dragonize'));
		assert(!Dex.getAbilityEffects('prismscale').has('dragonize'));
		assert.match(Dex.abilities.get('memoryfeast').desc, /30%.*Dream Eater/);
		assert(Dex.getAbilityEffects('falsecrown').has('unnerve'));
		assert(Dex.getAbilityEffects('unseenhands').has('longreach'));
		assert.match(Dex.abilities.get('falsecrown').desc, /20%.*one stage/);
		assert.match(Dex.abilities.get('unseenhands').desc, /2 PP.*1\/8/);
		assert.match(Dex.abilities.get('sharedanguish').desc, /55%.*1\/6.*FFA.*60%/);
		assert.match(Dex.abilities.get('immutable').desc, /25%/);
		assert.match(Dex.abilities.get('prismscale').desc, /25%.*cure status/);
		assert.equal(Dex.species.get('dragalge').abilities.S, 'Mutable Flesh');
		assert(!Object.values(Dex.species.get('goodra').abilities).includes('Mutable Flesh'));
		assert.equal(Dex.species.get('hypno').baseStats.spa, 113);
	});
	for (const [species, ability, type, bp] of [
		['Milotic-Mega', 'Royal Scales', 'Dragon', 108],
		['Milotic-Terajuma', 'Prism Scale', 'Normal', 90],
	]) {
		it('shows Hyper Voice as ' + type + ' with ' + ability, () => {
			const battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles',
				'|switch|p1a: Test|' + species + ', L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100']});
			try {
				const tips = new BattleTooltips(battle);
				const own = {speciesForme: species, ability, item: '', hp: 100, maxhp: 100,
					passives: [], level: 100, stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
				const html = tips.showMoveTooltip(Dex.moves.get('hypervoice'), 'move', battle.p1.active[0], own);
				assert(html.includes(type + '.png'), html);
				assert(html.includes('Base power: ' + bp), html);
			} finally {
				battle.destroy();
			}
		});
	}
});
