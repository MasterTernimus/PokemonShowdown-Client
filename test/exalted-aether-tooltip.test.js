'use strict';
const assert = require('assert').strict, fs = require('fs'), path = require('path');
require('./battle.test');
global.BattleMovedex = require('../play.pokemonshowdown.com/data/moves.js').BattleMovedex;
const {BattleTooltips} = new Function(fs.readFileSync(path.join(__dirname, '../play.pokemonshowdown.com/js/battle-tooltips.js'), 'utf8') + '\nreturn {BattleTooltips};')();
describe('Sky Tyrant move preview', () => {
	it('shows Jetstream charge, release and Strong Winds on Dragon and Flying moves', () => {
		const battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles', '|switch|p1a: Salamence|Salamence-Mega, L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100']});
		try {
			const p = battle.p1.active[0], own = {speciesForme: 'Salamence-Mega', ability: 'Sky Tyrant', baseAbility: 'Sky Tyrant', passives: ['aerilate'], item: '', hp: 100, maxhp: 100, level: 100, status: '', stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
			p.ability = 'Sky Tyrant'; const tips = new BattleTooltips(battle);
			const preview = id => tips.showMoveTooltip(Dex.moves.get(id), 'move', p, own);
			for (const id of ['doubleedge', 'dragonclaw', 'dragonpulse', 'hypervoice']) {
				assert(preview(id).includes('Jetstream clears your Attack'));
			}
			battle.weather = 'deltastream';
			p.volatiles.jetstreamready = ['jetstreamready'];
			assert(preview('dragonclaw').includes('calls Strong Winds without extending Tailwind'));
			for (const id of ['doubleedge', 'dragonclaw', 'dragonpulse', 'hypervoice']) {
				assert(preview(id).includes('Sky Tyrant ignores defensive boosts'));
				assert(preview(id).includes('Jetstream ignores screens'));
			}
			for (const id of ['roost', 'earthquake']) assert(!preview(id).includes('Jetstream ignores screens'));
			p.volatiles.gastroacid = ['gastroacid'];
			assert(!preview('doubleedge').includes('Sky Tyrant ignores defensive boosts'));
		} finally { battle.destroy(); }
	});
});
