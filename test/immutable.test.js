'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./battle.test');
const badge = new Function('$', 'window',
	fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
	'\nreturn immutableBadge;')({easing: {}}, {});

describe('Immutable status', () => {
	it('shows the new slots, description and Clear Body component', () => {
		assert.deepEqual(Dex.species.get('gholdengo').abilities, {0: 'Rattled', 1: 'Magician', H: 'Immutable'});
		assert.equal(Dex.species.get('persian').abilities[0], 'Merchant of Death');
		assert.equal(Dex.species.get('cryogonal').abilities.H, 'Immutable');
		assert.equal(Dex.species.get('klefki').abilities[1], 'Immutable');
		assert(Dex.getAbilityEffects('tomeofavarice').has('immutable'));
		assert(Dex.getAbilityEffects('immutable').has('clearbody'));
		assert.match(Dex.abilities.get('immutable').desc, /self-inflicted/);
	});
	it('shows only known, unsuppressed protection and tracks changes in either direction', () => {
		const battle = new Battle({debug: true, log: [
			'|init|battle', '|gen|9', '|gametype|singles', '|start',
			'|switch|p1a: Test|Gholdengo|100/100', '|switch|p2a: Foe|Klefki|100/100',
		]});
		try {
			battle.seekTurn(Infinity);
			const holder = battle.p1.active[0], foe = battle.p2.active[0];
			battle.myPokemon = [{ability: 'immutable'}];
			assert.equal(badge(foe), '');
			assert.match(badge(holder), /25% less attack damage/);
			assert.match(badge(holder), /critical hits and forced switches/);
			for (const ability of ['divinefavor', 'sacrededge', 'phalanxform', 'hollowhero']) {
				battle.myPokemon[0].ability = ability;
				assert.match(badge(holder), /10% less opposing attack damage/);
				holder.boosts.accuracy = -1;
				assert.equal(badge(holder), '');
				holder.boosts.accuracy = 0;
			}
			battle.myPokemon[0].ability = 'tomeofavarice';
			assert.match(badge(holder), /Immutable/);
			holder.boosts.spa = -1;
			assert.equal(badge(holder), '');
			holder.boosts.spa = 1;
			assert.equal(badge(holder), '');
			holder.boosts.spa = 0;
			assert.match(badge(holder), /Immutable/);
			holder.volatiles.gastroacid = ['gastroacid'];
			assert.equal(badge(holder), '');
		} finally {
			battle.destroy();
		}
	});
});
