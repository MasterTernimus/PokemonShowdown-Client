'use strict';
const assert = require('assert').strict;
const fs = require('fs');
require('./battle.test');
const PokemonSprite = new Function('$', 'window', fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') + '\nreturn PokemonSprite;')({easing: {}}, {});

describe('Battle status and delayed Wish indicators', () => {
	function setup() {
		const b = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|doubles',
			'|switch|p1a: Anna|Gardevoir|100/100', '|switch|p1b: Ally|Mew|100/100',
			'|switch|p2a: Foe|Mew|100/100', '|turn|1']});
		return b;
	}
	function render(p) {
		let html = '';
		PokemonSprite.prototype.updateStatbar.call({scene: {animating: true}, $statbar: {find: () => ({html: value => { html = value; }})}}, p);
		return html;
	}
	it('shows the Twin Stars bonuses and their handoff on the marked foe', () => {
		const b = setup(), q = b.p2.active[0];
		b.add('|-start|p2a: Foe|White Star|[silent]');
		assert.match(render(q), /White Star.*35% less.*whole side.*Final Cut/);
		b.add('|-end|p2a: Foe|White Star|[silent]');
		b.add('|-start|p2a: Foe|Black Star|[silent]');
		assert.match(render(q), /Black Star.*35% power.*Perfect Idol.*per entry/);
		assert(!q.volatiles.whitestar);
		b.destroy();
	});
	it('updates the Spotlight timer and removes the one-shot Final Scene badge', () => {
		const b = setup(), p = b.p1.active[0];
		b.add('|-sidestart|p1: Team|Star Spotlight|[turns] 3|[silent]');
		assert.equal(b.p1.sideConditions.starspotlight[2], 3);
		b.add('|-sidestart|p1: Team|Star Spotlight|[turns] 4|[silent]');
		assert.equal(b.p1.sideConditions.starspotlight[2], 4);
		b.add('|-start|p1a: Anna|Last Scene|[silent]');
		assert.match(render(p), /Final Scene.*117 power.*always crits/);
		b.add('|-end|p1a: Anna|Last Scene|[silent]');
		b.add('|-sideend|p1: Team|Star Spotlight|[silent]');
		assert(!b.p1.sideConditions.starspotlight && !p.volatiles.lastscene);
		b.destroy();
	});
	it('shows Written Fate on the target slot, follows a replacement and clears on impact', () => {
		const b = setup(), p = b.p1.active[0], q = b.p2.active[0];
		b.runMinor(['-start', 'p1a: Anna', 'move: Written Fate'], {});
		assert(!p.volatiles.writtenfate);
		b.add('|-start|p2a: Foe|Pending Attack|[silent]|[strike] writtenfate|[due] 2|[power] 120');
		assert.match(render(q), /Written Fate T2.*120 BP Psychic.*burned target/);
		assert(!render(p).includes('Written Fate'));
		b.add('|switch|p2a: Replacement|Chansey|100/100');
		b.add('|turn|2');
		const replacement = b.p2.active[0];
		assert.match(render(replacement), /pressure-ready.*Hits this turn/);
		b.add('|-end|p2a: Replacement|move: Written Fate');
		assert(!render(replacement).includes('Written Fate'));
		b.destroy();
	});
	it('shows Ill Omen power, upgrades the delayed strike and expires without a hit', () => {
		const b = setup(), p = b.p1.active[0];
		for (const [power, name] of [[60, 'Ill Omen'], [100, 'Doom Desire']]) {
			b.runMinor(['-start', 'p1a: Anna', 'Pending Attack'], {strike: 'doomdesire', due: '2', power: String(power)});
			assert(render(p).includes(name + ' T2'));
			assert(render(p).includes(power + ' BP Steel'));
		}
		assert(!render(p).includes('60 BP'));
		b.setTurn(3);
		assert(!render(p).includes('Doom Desire'));
		assert.match(PokemonSprite.getEffectTag('illomencooling'), /Omen rest.*following turn/);
		b.destroy();
	});
	it('tracks the current Embargo deadline, Omen Pulse charge and stat stages', () => {
		const b = setup(), p = b.p1.active[0];
		b.add('|-start|p1a: Anna|Embargo|[until] 3');
		b.add('|-start|p1a: Anna|Omen Pulse Charged|[silent]');
		b.add('|-boost|p1a: Anna|spa|2');
		assert.match(render(p), /Embargo T3.*through the end of turn 3/);
		assert.match(render(p), /Pulse 105.*even into Protect/);
		assert.match(render(p), /Raised by 2 stages/);
		b.add('|-end|p1a: Anna|Embargo');
		b.add('|-end|p1a: Anna|Omen Pulse Charged|[silent]');
		assert.doesNotMatch(render(p), /Embargo|Pulse 105/);
		b.destroy();
	});
	it('updates Ingrain for each garden stage and exposes starter help', () => {
		const b = setup(), p = b.p1.active[0];
		p.addVolatile('ingrain');
		for (const [stage, rate] of [[1, 16], [2, 8], [3, 8], [4, 4], [5, 4]]) {
			b.pseudoWeather = [['Flower Garden ' + stage, 0, 0]];
			assert(render(p).includes('Restores 1/' + rate + ' max HP'));
		}
		assert.match(PokemonSprite.getEffectTag('blazeactive'), /data-tooltip="pressure".*Fire attacks/);
		b.destroy();
	});
	it('shows readable separate attack and healing counters, scoped to the correct slots', () => {
		const b = setup(), p = b.p1.active[0], q = b.p2.active[0];
		b.runMinor(['-start', 'p1a: Anna', 'move: Nostras Wish'], {of: 'p2a: Foe', slot: 'attack', turns: '2'});
		b.runMinor(['-start', 'p1a: Anna', 'move: Wish'], {slot: 'heal', turns: '2', silent: '.'});
		assert(!p.volatiles.nostraswish);
		assert(render(p).includes('Wish&nbsp;2'));
		assert(render(q).includes('Nostra&nbsp;2'));
		assert(render(q).includes('at the end of the next turn.'));
		assert(!render(b.p1.active[1]).includes('Wish'));
		b.updateTurnCounters();
		assert(render(p).includes('Wish&nbsp;1'));
		assert(render(q).includes('at the end of this turn.'));
		b.runMinor(['-end', 'p2a: Foe', 'move: Nostras Wish'], {});
		b.runMinor(['-end', 'p1a: Anna', 'move: Wish'], {silent: '.'});
		assert(!render(p).includes('Wish')); assert(!render(q).includes('Nostra'));
	});
	it('survives switching and expires even when the delayed attack has no target', () => {
		const b = setup(), q = b.p2.active[0];
		b.runMinor(['-start', 'p1a: Anna', 'move: Nostras Wish'], {of: 'p2a: Foe', slot: 'attack', turns: '2'});
		b.add('|switch|p2a: Replacement|Chansey|100/100');
		assert(render(b.p2.active[0]).includes('Nostra&nbsp;2'));
		b.updateTurnCounters(); b.updateTurnCounters();
		assert(!render(b.p2.active[0]).includes('Nostra'));
	});
	it('does not show a stale caster badge for old replay messages', () => {
		const b = setup(), p = b.p1.active[0];
		b.runMinor(['-start', 'p1a: Anna', 'move: Nostras Wish'], {});
		assert(!render(p).includes('Nostras')); assert(!render(p).includes('[['));
	});
	it('shows Laser Focus on its holder until the server ends it, with the full move tooltip', () => {
		const b = setup(), holder = b.p1.active[0], other = b.p2.active[0];
		const move = Dex.moves.get('laserfocus');
		assert.match(move.shortDesc, /next (?:damaging )?(?:move|attack) that hits/i);
		assert.match(move.desc, /(?:next|following) turn/i);
		assert.match(move.desc, /(?:every|all) (?:hit|target)/i);
		b.runMinor(['-start', 'p1a: Anna', 'move: Laser Focus'], {});
		assert(render(holder).includes('title="' + BattleLog.escapeHTML(move.desc) + '"'));
		assert(render(holder).includes('Laser&nbsp;Focus'));
		assert(!render(other).includes('Laser&nbsp;Focus'));
		b.runMinor(['-end', 'p1a: Anna', 'move: Laser Focus'], {silent: '.'});
		assert(!render(holder).includes('Laser&nbsp;Focus'));
	});
});
