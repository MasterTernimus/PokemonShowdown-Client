'use strict';
const assert = require('assert').strict;
const fs = require('fs'), path = require('path'), vm = require('vm');
const context = require('./helpers/isolated-dex.cjs')();
const {Dex} = context;
describe('Omen Sight and concise warning displays', () => {
	for (const species of ['Absol', 'Absol-Mega', 'Absol-Mega-Z']) {
		it(species + ' shows the Omen Sight passive', () => {
			assert.deepEqual([...Dex.species.get(species).passives], [species === 'Absol' ? 'omensight' : 'omensightmega']);
		});
	}
	it('shows the sensing effects and numerical protection without implementation notes', () => {
		for (const id of ['anticipation', 'forewarn', 'omensight']) {
			const ability = Dex.abilities.get(id);
			assert(ability.exists);
			assert(ability.shortDesc.includes(id === 'omensight' ? 'Misaligned Stars' : '25%'));
			assert(ability.desc.includes('Psychic Terrain'));
			assert(!/Allies are not checked|initial checks|trigger twice|component:|This replaces/.test(ability.desc));
			assert(ability.shortDesc.length <= 100);
		}
		assert(Dex.abilities.get('omensight').desc.includes("each foe's warned moves"));
	});
	it('keeps the event evolutions’ individual passives separate from Absol’s Omen Sight', () => {
		assert.deepEqual([...Dex.species.get('Abysseon').passives], ['unnerve']);
		assert.deepEqual([...Dex.species.get('Divineon').passives], ['shielddust']);
		assert(Dex.getAbilityEffects('omensight').has('misalignedstars'));
		const edge = Dex.getAbilityEffects('omenedge');
		assert(edge.has('disastercall') && edge.has('bloodstainedsmile') && !edge.has('sharpness'));
		assert(!edge.has('pressure') && !edge.has('dualwield'));
		for (const id of ['omenedge', 'doomwarning']) {
			assert.match(Dex.abilities.get(id).desc, /Embargo for two turns/);
			assert.match(Dex.abilities.get(id).desc, /60-power Steel (?:hit|attack)/);
		}
		for (const id of ['shadowtag', 'crueltag']) {
			assert.doesNotMatch(Dex.abilities.get(id).desc, /0\.[78]\d*x damage|less attack damage/);
		}
	});
	it('keeps Magic Bounce on Doom Warning and moves sensing to the passive', () => {
		const ability = Dex.abilities.get('doomwarning');
		assert(ability.shortDesc.includes('Magic Bounce'));
		assert(!/Anticipation|reveals threats/.test(ability.desc + ability.shortDesc));
		assert(Dex.hasAbilityEffect(Dex.species.get('absolmega'), 'magicbounce'));
		for (const form of ['absolmega', 'absolmegaz']) {
			const species = Dex.species.get(form);
			assert(!Dex.hasAbilityEffect(species, 'forewarn'));
			assert(Dex.hasAbilityEffect(species, 'frisk'));
			assert(Dex.hasAbilityEffect(species, 'misalignedstars'));
			assert.equal(species.baseStats.atk, form === 'absolmega' ? 125 : 140);
			assert.equal(species.baseStats.spa, form === 'absolmega' ? 160 : 99);
		}
	});
	it('renders the revealed move and records it on the correct opponent', () => {
		const root = path.resolve(__dirname, '../play.pokemonshowdown.com');
		context.BattleText = require(path.join(root, 'data/text.js')).BattleText;
		for (const file of ['battle-scene-stub', 'battle-text-parser', 'battle']) {
			vm.runInContext(fs.readFileSync(path.join(root, 'js', file + '.js'), 'utf8'), context);
		}
		const line = '|-activate|p1a: Absol|passive: Omen Sight|Moonblast|[of] p2a: Mew';
		const {args, kwArgs} = context.BattleTextParser.parseBattleLine(line);
		assert.equal(kwArgs.move, 'Moonblast');
		const parser = new context.BattleTextParser();
		assert(parser.parseArgs(args, kwArgs).includes('Moonblast'));
		const battle = new context.Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles',
			'|switch|p1a: Absol|Absol, L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100']});
		battle.runMinor(args, kwArgs);
		assert(battle.p2.active[0].moveTrack.some(entry => entry[0] === 'Moonblast'));
		battle.destroy();
	});
});
