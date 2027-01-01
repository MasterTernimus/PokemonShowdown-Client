'use strict';

const assert = require('assert').strict;
const fs = require('fs');
require('./battle.test');
const sprite = new Function('$', 'window', fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
	'\nreturn PokemonSprite;')({easing: {}}, {});

describe('Hex Pressure and Witchfire', () => {
	it('shows the new sequence and keeps the curse on its victim', () => {
		const badges = sprite.statusTable;
		assert.match(badges.hexpressure12, /Spite.*Disable/);
		assert.match(badges.hexpressure22, /1\/8 HP/);
		assert.doesNotMatch(badges.hexpressure22, /30%|Speed|2 stages/);
		assert.match(badges.witchfire, /Switch out/);
		const battle = new Battle({debug: true, log: ['|gen|9', '|gametype|singles',
			'|switch|p1a: Delphox|Delphox-Mega|100/100', '|switch|p2a: Mew|Mew|100/100',
			'|-start|p1a: Delphox|Hex Pressure 2/2', '|-start|p2a: Mew|Witchfire',
			'|-end|p1a: Delphox|Hex Pressure 2/2']});
		try {
			battle.seekTurn(Infinity);
			const user = battle.getPokemon('p1a: Delphox'), foe = battle.getPokemon('p2a: Mew');
			assert(!user.volatiles.hexpressure22 && !user.volatiles.witchfire);
			assert(foe.volatiles.witchfire);
			battle.runMinor(['-end', 'p2a: Mew', 'Witchfire'], {});
			assert(!foe.volatiles.witchfire);
		} finally {
			battle.destroy();
		}
	});

	it('shows the right Falinks passive and active roles', () => {
		for (const id of ['falinks', 'falinksmega']) assert.deepEqual(Dex.species.get(id).passives, ['unitedfront']);
		assert.equal(Dex.species.get('falinks').abilities.H, 'Battle Armor');
		const effects = Dex.getAbilityEffects('phalanxform');
		assert(effects.has('guardianpresence'));
		assert(effects.has('friendguard'));
		assert(effects.has('powerspot'));
		assert(!effects.has('battlearmor'));
	});
});
