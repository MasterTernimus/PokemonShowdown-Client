'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./battle.test');
const Sprite = new Function('$', 'window',
	fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
	'\nreturn PokemonSprite;')({easing: {}}, {});
const badges = Sprite.statusTable;

describe('New Mega meters and mirrored techniques', () => {
	it('shows three Reboot stages and describes rearming only on the next entry', () => {
		assert.match(Dex.abilities.get('Adaptive Core').desc, /Three charges rearm/);
		assert.match(badges.rebootcharge, /Reboot 1\/3/);
		assert.match(badges.rebootsecondcharge, /Reboot 2\/3/);
		assert(!badges.rebootsecondcharge.includes('pressure-ready'));
		assert.match(badges.rebootready, /pressure-ready/);
		assert.match(badges.rebootready, /next entry renews Laser Focus and Lock-On/);
	});
	for (const [ability, title, effect] of [
		['Void Voice', 'Devotion', 'Safeguard'],
		['Expiration', 'Threefold Ruin', 'Taunt'],
		['Astral Core', 'Cosmic Spin', 'hazards'],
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
	for (const [ability, title] of [
		['Tome of Avarice', 'Forbidden Knowledge'], ['Enlightenment', 'Mantra'], ['Atrocity', 'Cinderheart'], ['Street Tyrant', 'Shakedown'],
		['Rime Knuckle', 'Icebreaker'], ['Bog Body', 'Capacitor'], ['Slow Clamp', 'Slow Boil'],
	]) {
		it('removes ' + title + ' from live badges, the bench and help text', () => {
			const id = title.toLowerCase().replace(/ /g, '');
			assert(!badges[id + 'charge'] && !badges[id + 'ready']);
			for (const bankedPressure of [1, 2]) assert.equal(Dex.getBankedPressureLabel({ability, bankedPressure}), '');
			const entry = Dex.abilities.get(ability);
			assert(entry.exists && ![entry.shortDesc, entry.desc].some(text => text.includes(title)));
		});
	}
	it('shows Limitless on both Megas, Wyrdeer and Golduck', () => {
		assert.equal(Dex.species.get('wyrdeer').abilities.H, 'Limitless');
		assert.equal(Dex.species.get('golduck').abilities.S, 'Limitless');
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
	it('shows a single light infinity symbol for either first hit on Mega Metagross only', () => {
		const holder = id => ({getSpecies: () => Dex.species.get(id)});
		const mega = holder('metagrossmega');
		const charging = Sprite.getEffectTag('limitlessphysical', mega);
		assert.equal(charging.replace(/<[^>]+>/g, '').trim(), '∞');
		assert.match(charging, /Charging/);
		assert.doesNotMatch(charging, /pressure-ready|physical|special|1\/2/i);
		for (const id of ['metagross', 'lucariomega', 'wyrdeer']) {
			assert.equal(Sprite.getEffectTag('limitlessphysical', holder(id)), '');
			assert.equal(Sprite.getEffectTag('limitlessspecial', holder(id)), '');
		}
		assert.equal(Sprite.getEffectTag('limitlessspecial', mega), charging);
		assert.match(Sprite.getEffectTag('infinityready', mega), /pressure-ready/);
	});
	it('hides progress by default and shows only the infinity symbol when ready', () => {
		for (const id of ['limitlessphysical', 'limitlessspecial']) {
			assert.equal(Sprite.getEffectTag(id), '');
		}
		for (const id of ['infinityready', 'limitlessready']) {
			const tag = Sprite.getEffectTag(id);
			assert.equal(tag.replace(/<[^>]+>/g, '').trim(), '∞');
			assert.match(tag, /aria-label="[^"]*1\.3×/);
			assert.match(tag, /data-tooltip="pressure"/);
		}
		assert.match(Sprite.getEffectTag('infinityready'), /halve one incoming/);
		assert.match(Sprite.getEffectTag('limitlessready'), /Infinity spent/);
	});
	it('keeps the other mirrored technique indicators intact', () => {
		assert(Dex.getAbilityEffects('limitless').has('convergence'));
		assert.match(Dex.abilities.get('malevolentshrine').desc, /Substitute/);
		assert.match(badges.shrineslice, /non-slicing attack/);
		assert.match(badges.shrineother, /a slicing attack/);
		assert.match(badges.shrineready, /50% more damage/);
	});
});
