'use strict';
const assert = require('assert').strict;
const fs = require('fs');
require('./battle.test');
const Sprite = new Function('$', 'window',
	fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') + '\nreturn Object.assign(PokemonSprite, {rksTypeBadge});')({easing: {}}, {});

describe('Battle HUD effects', () => {
	it('explains the single spread Verdict in FFA and the dual strike outside FFA', () => {
		const b = new Battle({debug: true, log: ['|gen|9', '|switch|p1a: Gallade|Gallade-Mega, L100|100/100']});
		try {
			const p = b.p1.active[0];
			p.ability = 'Sacred Edge';
			assert.match(Sprite.getEffectTag('verdictready', p), /hits twice/);
			b.gameType = 'freeforall';
			assert.match(Sprite.getEffectTag('verdictready', p), /hits every foe once/);
			p.ability = 'Divine Favor';
			assert.doesNotMatch(Sprite.getEffectTag('verdictready', p), /hits every foe once/);
		} finally {
			b.destroy();
		}
	});
	it('updates one compact RKS badge per rotation and keeps other type changes separate', () => {
		const b = new Battle({debug: true, log: ['|gen|9', '|switch|p1a: Silvally|Silvally, L100|100/100']});
		try {
			b.addPseudoWeather('New World Terrain', 0);
			const p = b.p1.active[0];
			for (const type of ['Fire', 'Water', 'Steel']) {
				b.runMinor(['-start', 'p1a: Silvally', 'typechange', type], {from: 'ability: RKS System'});
				const badge = Sprite.rksTypeBadge(p);
				assert(badge.includes('RKS System · ' + type), badge);
				assert.match(badge, /New World.*end of each turn/);
				assert.equal(badge.split('<img').length, 2);
				assert(!badge.includes('Fire Memory'));
			}
			b.runMinor(['-start', 'p1a: Silvally', 'typechange', 'Dark'], {from: 'move: Soak'});
			assert.equal(Sprite.rksTypeBadge(p), '');
		} finally {
			b.destroy();
		}
	});
	it('shows separate Siren guards on their actual protocol starts and removes each on end', () => {
		const b = new Battle({debug: true, log: ['|gen|9', '|switch|p1a: Mew|Mew, L100|100/100']});
		try {
			const p = b.p1.active[0];
			for (const [id, text] of [['sirenswrath', "move: Siren's Wrath"], ['sirensveil', "Siren's Veil"]]) {
				b.runMinor(['-start', 'p1a: Mew', text], {});
				assert(p.volatiles[id]);
				const badge = Sprite.getEffectTag(id, p);
				assert.match(badge, /data-tooltip="pressure"/);
				assert.match(badge, /<svg /);
				assert.match(badge, id === 'sirenswrath' ? /25%.*30%.*35%/ : /1\.3x/);
				b.runMinor(['-end', 'p1a: Mew', text], {});
				assert(!p.volatiles[id]);
			}
		} finally {
			b.destroy();
		}
	});
	it('uses explicit badges and respects the stored Power Shift mode', () => {
		for (const id of ['motherguard', 'snarevine', 'powershift', 'roaroftime']) {
			assert.match(Sprite.getEffectTag(id), /data-help="[^"]+"/);
		}
		assert.doesNotMatch(Sprite.getEffectTag('powershift'), /Sp\. Atk/);
		assert.match(Sprite.getEffectTag('powershift', {volatiles: {powershift: ['powershift', true]}}), /Sp\. Atk/);
	});
	it('keeps numeric icon entities readable when two meters combine', () => {
		const badge = Sprite.combineMeters(['omenpulsecharged', 'illomencooling'].map(id => Sprite.getEffectTag(id)));
		assert.match(badge, /✦.*◔/);
		assert.doesNotMatch(badge, /&amp;#\d+;/);
	});
});
