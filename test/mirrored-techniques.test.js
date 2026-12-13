'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./battle.test');
const badges = new Function('$', 'window',
	fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
	'\nreturn PokemonSprite.statusTable;')({easing: {}}, {});

describe('New Mega meters and mirrored techniques', () => {
	for (const [ability, title, effect] of [
		['Void Voice', 'Devotion', 'Safeguard'],
		['Tome of Avarice', 'Forbidden Knowledge', '2 PP'],
		['Expiration', 'Threefold Ruin', 'Taunt'],
		['Astral Core', 'Cosmic Spin', 'hazards'],
		['Street Tyrant', 'Shakedown', 'Defense'],
	]) {
		it('shows ' + title + ' in the dex, on the bench and over the active holder', () => {
			const id = title.toLowerCase().replace(/ /g, '');
			assert(Dex.abilities.get(ability).desc.includes(title));
			for (const bankedPressure of [1, 2]) {
				assert.equal(Dex.getBankedPressureLabel({ability, bankedPressure}), title + (bankedPressure === 2 ? ' ready' : ' 1/2'));
				const html = badges[id + (bankedPressure === 2 ? 'ready' : 'charge')];
				assert(html.includes('data-tooltip="pressure"') && html.includes(effect));
				assert.equal(html.includes('pressure-ready'), bankedPressure === 2);
			}
		});
	}
	it('shows Limitless on both Megas and in Wyrdeer’s event slot only', () => {
		assert.equal(Dex.species.get('wyrdeer').abilities.S, 'Limitless');
		assert.equal(Dex.species.get('metagross').abilities[0], 'Convergence');
		assert.equal(Dex.species.get('lucario').abilities[1], 'Convergence');
		assert(!Dex.getAbilityEffects('convergence').has('limitless'));
		for (const id of ['insight', 'coldlogic']) {
			assert(Dex.getAbilityEffects(id).has('limitless'));
			assert(Dex.getAbilityEffects(id).has('convergence'));
			assert.match(Dex.abilities.get(id).shortDesc, /Limitless/);
			assert.match(Dex.abilities.get(id).desc, /Infinity/);
		}
	});
	it('shows the missing hit type and whether Infinity has been spent', () => {
		assert(Dex.getAbilityEffects('limitless').has('convergence'));
		assert.match(Dex.abilities.get('malevolentshrine').desc, /Substitute/);
		assert.match(badges.limitlessphysical, /special attack/);
		assert.match(badges.limitlessspecial, /physical attack/);
		assert.match(badges.infinityready, /halve one incoming/);
		assert.match(badges.limitlessready, /Infinity spent/);
		assert.match(badges.shrineslice, /non-slicing attack/);
		assert.match(badges.shrineother, /a slicing attack/);
		assert.match(badges.shrineready, /50% more damage/);
	});
});
