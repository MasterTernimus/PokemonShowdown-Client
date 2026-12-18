'use strict';

const assert = require('assert').strict;
const fs = require('fs');
require('./battle.test');
const sprite = new Function('$', 'window', fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
	'\nreturn PokemonSprite;')({easing: {}}, {});

describe('FFA protection indicators', () => {
	for (const players of [3, 4]) {
		it(players + 'P: keeps the shield and priority badge on their respective Pokémon', () => {
			const slots = ['p1a', 'p2a', 'p3b', 'p4b'].slice(0, players);
			const battle = new Battle({debug: true, log: ['|gen|9', '|gametype|freeforall',
				...slots.map(slot => '|switch|' + slot + ': Mew|Mew|100/100'),
				'|-start|p3b: Mew|Crossfire Guard 25', '|-start|p1a: Mew|Cornered Instinct Ready']});
			try {
				battle.seekTurn(Infinity);
				const protectedMon = battle.getPokemon('p3b: Mew'), priorityMon = battle.getPokemon('p1a: Mew');
				assert(protectedMon.volatiles.crossfireguard25);
				assert(!priorityMon.volatiles.crossfireguard25);
				assert(priorityMon.volatiles.corneredinstinctready);
				assert(!protectedMon.volatiles.corneredinstinctready);
				battle.runMinor(['-end', 'p3b: Mew', 'Crossfire Guard 25'], {silent: true});
				assert(!protectedMon.volatiles.crossfireguard25);
				assert(priorityMon.volatiles.corneredinstinctready);
			} finally {
				battle.destroy();
			}
		});
	}
	it('links each half charge to its next step and release, including both Jetstream orders', () => {
		const partial = Object.values(sprite.statusTable).filter(html => typeof html === 'string' && html.includes('1/2" data-next='));
		assert(partial.length >= 40);
		for (const html of partial) {
			assert.match(html, /data-next="[^"]+"/);
			assert.match(html, /data-help="[^"]+"/);
		}
		assert.match(sprite.getEffectTag('jetstreamcharge'), /Land a Dragon hit.*Strong Winds/);
		assert.match(sprite.getEffectTag('jetstreamdragoncharge'), /Land a Flying hit.*Strong Winds/);
		assert.match(sprite.getEffectTag('jetstreamready'), /2 turns of Tailwind/);
		assert.match(sprite.getEffectTag('jetstreamready'), /ignores screens.*lower all foes.*ignore defensive boosts/);
	});
	it('shows Heat, Meltdown and Cooling on the holder', () => {
		const battle = new Battle({debug: true, log: ['|gen|9', '|switch|p1a: Emboar|Emboar-Mega, L100|100/100',
			'|switch|p2a: Mew|Mew, L100|100/100', '|-start|p1a: Emboar|Forge Charge']});
		try {
			battle.seekTurn(Infinity);
			const holder = battle.getPokemon('p1a: Emboar');
			for (const [id, label] of [['forgecharge', 'Forge Charge'], ['forgeready', 'Forge Ready'], ['furnacecooling', 'Furnace Cooling']]) {
				if (id !== 'forgecharge') battle.runMinor(['-start', 'p1a: Emboar', label], {});
				assert(holder.volatiles[id]);
				assert(!battle.getPokemon('p2a: Mew').volatiles[id]);
				battle.runMinor(['-end', 'p1a: Emboar', label], {silent: true});
				assert(!holder.volatiles[id]);
			}
		} finally {
			battle.destroy();
		}
		const partial = sprite.getEffectTag('forgecharge');
		assert.match(partial, /Half recoil/);
		assert.match(partial, /Switching saves Heat/);
		const ready = sprite.getEffectTag('forgeready');
		assert.match(ready, /No recoil/);
		for (const html of [partial, ready]) {
			assert.match(html, /Furnace Crash has at least 100 BP/);
			assert.match(html, /burns one foe/);
			assert.match(html, /screens and 1 Defense stage/);
		}
		const hide = sprite.getEffectTag('furnacecooling');
		assert.match(hide, /data-tooltip="pressure"/);
		assert.match(hide, /60% on contact, 100% on Volcanic/);
		assert.match(hide, /Heat pauses.*end of the following turn/);
	});
	it('shows the Blessing meter and explains Verdict on the holder alone', () => {
		for (const [id, label] of [['blessing1', 'Blessing 1/3'], ['blessing2', 'Blessing 2/3'], ['verdictready', 'Verdict Ready']]) {
			const html = sprite.getEffectTag(id);
			assert(html.includes(label));
			assert.match(html, /data-tooltip="pressure"/);
		}
		assert.match(sprite.getEffectTag('verdictready'), /1\/4 HP/);
		const {Dex} = require('./helpers/isolated-dex.cjs')();
		assert(Dex.getAbilityEffects('sacrededge').has('divinefavor'));
		assert(Dex.getAbilityEffects('divinefavor').has('innerfocus'));
		assert(!Dex.getAbilityEffects('monarchofice').has('competitive'));
		assert(Dex.getAbilityEffects('emperorsresolve').has('competitive'));
		assert.equal(Dex.moves.get('crestcannon').basePower, 90);
		for (const id of ['aegislash', 'aegislashblade', 'gallade']) {
			assert(Object.values(Dex.species.get(id).abilities).includes('Divine Favor'));
		}
		for (const id of ['ceruledge', 'leavanny']) {
			assert.equal(Dex.species.get(id).abilities[id === 'ceruledge' ? 'H' : 0], 'Spirit Knight');
			assert(!Object.values(Dex.species.get(id).abilities).includes('Divine Favor'));
		}
	});
	it('renders shield tiers and priority with readable text and a tooltip', () => {
		for (const reduction of [25, 40, 50, 60, 70]) {
			const html = sprite.getEffectTag('crossfireguard' + reduction);
			assert(html.includes('Crossfire −' + reduction + '%'));
			assert(html.includes('data-tooltip="pressure"'));
			assert.match(html, /data-help="[^"]+"/);
		}
		assert.match(sprite.getEffectTag('corneredinstinctready'), /Cornered \+1/);
		assert.match(sprite.getEffectTag('crossfirebrace'), /Quick Guard/);
	});
	it('offers Cornered Instinct on all three recipients and describes the new move effects', () => {
		const {Dex} = require('./helpers/isolated-dex.cjs')();
		for (const id of ['mightyena', 'zangoose', 'granbull']) assert.equal(Dex.species.get(id).abilities[id === 'mightyena' ? 'H' : id === 'granbull' ? '1' : 'S'], 'Cornered Instinct');
		assert.match(Dex.abilities.get('corneredinstinct').desc, /half HP/);
		for (const id of ['shelltrap', 'quickguard', 'retaliate']) assert.match(Dex.moves.get(id).shortDesc, /FFA/);
	});
	it('offers the new response abilities and shows both components on Bastiodon and Scrafty', () => {
		const {Dex} = require('./helpers/isolated-dex.cjs')();
		for (const [species, slot, name] of [
			['stoutland', '1', 'Rear Guard'], ['falinks', '1', 'Rear Guard'],
			['throh', '1', 'Turnabout'], ['grapploct', '1', 'Turnabout'],
			['bastiodon', '1', 'Rampart Watch'], ['scrafty', '1', 'Hot Streak'],
		]) assert.equal(Dex.species.get(species).abilities[slot], name);
		assert(Dex.getAbilityEffects('rampartwatch').has('stalwart'));
		assert(Dex.getAbilityEffects('rampartwatch').has('rearguard'));
		assert(Dex.getAbilityEffects('gangleader').has('turnabout'));
		assert(Dex.getAbilityEffects('gangleader').has('moxie'));
		for (const id of ['comeuppance', 'focuspunch', 'bide', 'craftyshield']) assert.match(Dex.moves.get(id).desc, /FFA|crossfire/);
		assert.match(sprite.getEffectTag('rearguard'), /Rear Guard/);
	});
});
