'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./battle.test');
const {raidBadge, PokemonSprite} = new Function('$', 'window',
	fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
	'\nreturn {raidBadge, PokemonSprite};')({easing: {}}, {});

describe('G-Max raid display', () => {
	for (const [role, phase, final] of [
		['ravager', 'Rampage', 'Cataclysm'], ['titan', 'Fortress', 'Last Bastion'],
		['overlord', 'Dominion', 'Absolute Dominion'],
	]) {
		it('replaces the ' + role + ' charge, phase, Enrage and cooldown display in replays', () => {
			const battle = new Battle({debug: true, log: [
				'|init|battle', '|gen|9', '|gametype|singles', '|start',
				'|switch|p1a: Test|Mew|100/100', '|switch|p2a: Foe|Mew|100/100',
			]});
			try {
				battle.seekTurn(Infinity);
				function update(charge, turns, rage, rest, shield = 0) {
					battle.add('|-start|p1a: Test|Raid|[role] ' + role + '|[charge] ' + charge + '|[turns] ' + turns +
						'|[rage] ' + rage + '|[rest] ' + rest + '|[shield] ' + shield + '|[silent]');
					battle.seekTurn(Infinity);
					assert(!battle.p2.active[0].volatiles.raid);
					return raidBadge(battle.p1.active[0].volatiles.raid[1], true);
				}
				const charge = update(2, 0, 0, 0);
				assert.match(charge, /2\/3/);
				assert.match(charge, /Crossfire/);
				assert(charge.includes(phase) && charge.includes(final));
				assert.match(charge, /data-tooltip="raid"/);
				assert(update(0, 3, 0, 0).includes(phase + ' · 3T'));
				const active = update(0, 1, 2, 0, role === 'titan' ? 42 : 0);
				assert(active.includes(final + ' · 1T'));
				assert.equal(active.includes('width:42%'), role === 'titan');
				const rest = update(0, 0, 1, 3);
				assert.match(rest, /Rest 3T/);
				assert(!rest.includes('raid-barrier'));
				assert.match(rest, /Already used/);
			} finally {
				battle.destroy();
			}
		});
	}
	it('shows the reduced role bonuses and conditional Titan healing', () => {
		const titan = raidBadge({role: 'titan', guard: '1'});
		assert.match(titan, /this battle deals 10% less.*1\/32 HP.*6\.25% of max HP.*10% of max HP/);
		assert.doesNotMatch(titan, /Heal 1\/16 HP per turn/);
		assert.match(raidBadge({role: 'ravager'}), /First damaging attack each turn.*10% more.*1\/16 HP on a KO.*20% more and bypasses screens/);
		assert.match(raidBadge({role: 'overlord'}), /multiplied by 1\.2.*1\/32 HP.*10% less.*once per awakening.*Clear enemy Attack and Sp. Atk boosts.*15% less instead/);
		for (const ability of ['Liquid Fortress', 'Baked Bliss']) {
			assert.match(Dex.abilities.get(ability).desc, /Once per turn.*1\/32 max HP/);
		}
	});
	it('describes marks and refuses untrusted role names and out-of-range bar widths', () => {
		assert.match(PokemonSprite.getEffectTag('raidmark'), /Marked/);
		assert.equal(raidBadge({role: 'invalid'}), '');
		assert.match(raidBadge({role: 'titan', shield: '402'}), /width:100%/);
	});
	it('loads the four replacements and the three expanded ability descriptions', () => {
		for (const [species, name] of [
			['Meowth-Gmax', 'Golden Tyrant'], ['Melmetal-Gmax', 'Liquid Fortress'],
			['Urshifu-Gmax', 'Unseen Tyrant'], ['Urshifu-Rapid-Strike-Gmax', 'Endless Torrent'],
		]) {
			assert.equal(Dex.species.get(species).abilities[0], name);
			assert(Dex.abilities.get(name).exists);
		}
		assert.match(Dex.abilities.get('Gigavolt').desc, /Raid Charge/);
		assert.match(Dex.abilities.get('Baked Bliss').desc, /Ripen/);
		assert.match(Dex.abilities.get('Mountain Hunger').desc, /Fortress/);
	});
});
