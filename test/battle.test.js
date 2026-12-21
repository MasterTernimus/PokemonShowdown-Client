const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
// These asset tests exercise the custom static fallback. Animated routing is
// tested separately, so neither branch masks a regression in the other.
function staticSpriteData(...args) {
 const prefs = Dex.prefs;
 Dex.prefs = key => key === 'nogif' ? true : prefs.call(Dex, key);
 try { return Dex.getSpriteData(...args); } finally { Dex.prefs = prefs; }
}

window = global;
global.BattleAliases = require('../play.pokemonshowdown.com/data/aliases').BattleAliases;

global.BattlePokedex = require('../play.pokemonshowdown.com/data/pokedex.js').BattlePokedex;
global.BattleAbilities = require('../play.pokemonshowdown.com/data/abilities.js').BattleAbilities;
global.BattlePokemonSprites = {};
global.BattlePokemonSpritesBW = {};
const BattleTeambuilderTable = require('../play.pokemonshowdown.com/data/teambuilder-tables.js').BattleTeambuilderTable;
for (let gen = 1; gen <= 9; gen++) {
	const table = BattleTeambuilderTable['gen' + gen] = BattleTeambuilderTable.gen9natdex;
	for (const key of ['overrideAbilityData', 'overrideItemDesc', 'overrideMoveData', 'overrideSpeciesData', 'overrideTypeChart', 'removeType']) {
		if (!table[key]) table[key] = {};
	}
}
global.BattleTeambuilderTable = BattleTeambuilderTable;
require('../play.pokemonshowdown.com/js/battle-dex-data.js');
require('../play.pokemonshowdown.com/js/battle-dex.js');
require('../play.pokemonshowdown.com/js/battle-scene-stub.js');
global.BattleText = require('../play.pokemonshowdown.com/data/text.js').BattleText;
global.BattleLog = new Function(require('fs').readFileSync(require('path').join(__dirname, '../play.pokemonshowdown.com/js/battle-log.js'), 'utf8') + '\nreturn BattleLog;')();
require('../play.pokemonshowdown.com/js/battle-text-parser.js');
require('../play.pokemonshowdown.com/js/battle.js');

describe('Battle', () => {
	it('shows the shared weather announcement for both Cloud Nine and Air Lock', () => {
		const parser = new BattleTextParser();
		for (const ability of ['Cloud Nine', 'Air Lock']) {
			const log = parser.extractMessage('|-ability|p1a: Golduck|' + ability);
			assert.ok(log.includes(ability));
			assert.match(log, /effects of the weather disappeared/i);
		}
		assert.equal(parser.template('end', 'Power Trick'), parser.template('start', 'Power Trick'));
	});

	it('continues the replay when shared ability text is missing or cyclic', () => {
		const parser = new BattleTextParser();
		const airLock = BattleText.airlock;
		try {
			delete BattleText.airlock;
			const log = parser.extractMessage('|-ability|p1a: Golduck|Cloud Nine\n|-message|Still playing!');
			assert.match(log, /Cloud Nine/);
			assert.match(log, /Still playing!/);
			assert.doesNotMatch(log, /undefined|#airlock|\[EFFECT\]/);
			assert.equal(parser.template('start', 'Cloud Nine', 'Power Trick'), parser.template('start', 'Power Trick'));
			BattleText.airlock = {start: '#cloudnine'};
			assert.equal(parser.template('start', 'Cloud Nine', 'NODEFAULT'), '');
			BattleText.airlock = {start: ''};
			assert.equal(parser.template('start', 'Cloud Nine', 'Power Trick'), '');
		} finally {
			BattleText.airlock = airLock;
		}
	});

	it('hides the Ability Shield announcement in replays and keeps other block messages', () => {
		const parser = new BattleTextParser();
		assert.equal(parser.extractMessage('|-block|p1a: Espeon|item: Ability Shield').trim(), '');
		assert.match(parser.extractMessage('|-block|p1a: Espeon|move: Protect'), /protected/i);
	});
	for (const event of ['Flash Fire|[from] item: Elemental Seed', 'ability: Flash Fire']) {
		it('keeps Unburden when a seed grants Fire Boost using ' + event, () => {
			const battle = new Battle({debug: true, log: [
				'|init|battle', '|gen|9', '|gametype|singles', '|switch|p1a: Balloon|Drifblim|100/100',
				'|-ability|p1a: Balloon|Unburden', '|-enditem|p1a: Balloon|Elemental Seed',
				'|-message|Balloon raised its Fire power!', '|-boost|p1a: Balloon|spa|1',
				'|-start|p1a: Balloon|' + event,
			]});
			battle.seekTurn(Infinity);
			const holder = battle.p1.active[0];
			assert.equal(holder.ability, 'Unburden');
			assert(holder.volatiles.flashfire);
			battle.destroy();
		});
	}
 it('shows starter boost markers without overwriting the selected composite ability', () => {
  const battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles', '|switch|p1a: Bloom|Venusaur, L100|100/100']});
  const pokemon = battle.p1.active[0]; pokemon.ability = 'Pollen Bloom';
  for (const id of ['overgrowactive', 'blazeactive', 'torrentactive', 'cocoonactive']) {
   battle.runMinor(['-start', 'p1a: Bloom', id], {silent: '.'});
   assert(pokemon.volatiles[id]); assert.equal(pokemon.ability, 'Pollen Bloom');
   battle.runMinor(['-end', 'p1a: Bloom', id], {silent: '.'});
   assert(!pokemon.volatiles[id]); assert.equal(pokemon.ability, 'Pollen Bloom');
  }
  battle.destroy();
 });

	it('keeps one Stockpile tag when Accumulation consumes a layer', () => {
		const battle = new Battle({debug: true, log: [
			'|init|battle', '|gen|9', '|gametype|singles',
			'|switch|p1a: Sirius|Seviper, L100|100/100',
		]});
		const sirius = battle.p1.active[0];
		for (const layer of [1, 2, 3, 2, 1]) {
			battle.runMinor(['-start', 'p1a: Sirius', `stockpile${layer}`], {});
			assert.deepEqual(
				Object.keys(sirius.volatiles).filter(id => id.startsWith('stockpile')),
				[`stockpile${layer}`]
			);
		}
		battle.runMinor(['-end', 'p1a: Sirius', 'Stockpile'], {});
		assert.equal(Object.keys(sirius.volatiles).filter(id => id.startsWith('stockpile')).length, 0);
		battle.destroy();
	});
	it('replaces Flower Garden stages without timers and preserves room effects', () => {
		const battle = new Battle({debug: true});
		battle.gen = 9;
		battle.runMinor(['-fieldstart', 'Electric Terrain'], {});
		battle.runMinor(['-fieldstart', 'Trick Room'], {});
		for (let stage = 1; stage <= 5; stage++) {
			battle.runMinor(['-fieldstart', `Flower Garden ${stage}`], {});
			assert.deepEqual(battle.pseudoWeather.filter(pw => pw[0] !== 'Trick Room'), [[`Flower Garden ${stage}`, 0, 0]]);
			assert(battle.hasPseudoWeather('Trick Room'));
		}
		battle.runMinor(['-fieldstart', 'Burning Terrain'], {garden: '.'});
		assert.deepEqual(battle.pseudoWeather.filter(pw => pw[0] !== 'Trick Room'), [['Burning Terrain', 0, 0]]);
		for (const stage of [3, 2, 1]) {
			battle.runMinor(['-fieldstart', `Flower Garden ${stage}`], {});
			assert.deepEqual(battle.pseudoWeather.filter(pw => pw[0] !== 'Trick Room'), [[`Flower Garden ${stage}`, 0, 0]]);
		}
		battle.runMinor(['-fieldend', 'Flower Garden 1'], {});
		assert.deepEqual(battle.pseudoWeather.map(pw => pw[0]), ['Trick Room']);
		battle.destroy();
	});
	it('registers Mega Sunflora stats, stone, ability, and all four BW sprites', () => {
		global.BattleItems = require('../play.pokemonshowdown.com/data/items.js').BattleItems;
		const base = Dex.species.get('Sunflora');
		assert.equal(base.baseStats.def, 70);
		assert.equal(base.baseStats.spd, 85);
		assert(base.otherFormes.includes('Sunflora-Mega'));
		const mega = Dex.species.get('Sunflora-Mega');
		assert.deepEqual(mega.baseStats, {hp: 90, atk: 70, def: 95, spa: 150, spd: 105, spe: 60});
		assert.deepEqual(mega.types, ['Grass', 'Fire']);
		assert.equal(mega.abilities[0], 'Solar Hydra');
		assert.equal(Dex.items.get('Sunflorite').megaStone.Sunflora, 'Sunflora-Mega');
		assert.match(Dex.getItemIcon('Sunflorite'), /itemicons\/sunflorite.png/);
		for (const gen of [5, 9]) {
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = Dex.getSpriteData('Sunflora-Mega', front, {gen, shiny});
					const dir = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					assert(sprite.url.includes(`/sprites/${dir}/sunflora-mega.png`), sprite.url);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', dir, 'sunflora-mega.png')));
				}
			}
		}
	});
	it('registers Claydol-Mega, Claydolite, and all four supplied BW sprites', () => {
		global.BattleItems = require('../play.pokemonshowdown.com/data/items.js').BattleItems;
		const mega = Dex.species.get('Claydol-Mega');
		assert.deepEqual(mega.types, ['Ground', 'Psychic']);
		assert.deepEqual(mega.baseStats, {hp: 60, atk: 100, def: 135, spa: 100, spd: 150, spe: 55});
		assert.equal(mega.abilities[0], 'World Axis');
		assert(Dex.species.get('Claydol').otherFormes.includes('Claydol-Mega'));
		assert.equal(Dex.items.get('Claydolite').megaStone.Claydol, 'Claydol-Mega');
		assert.match(Dex.getItemIcon('Claydolite'), /itemicons\/claydolite.png/);
		for (const gen of [5, 9]) {
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = Dex.getSpriteData('Claydol-Mega', front, {gen, shiny});
					const dir = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					assert(sprite.url.includes(`/sprites/${dir}/claydol-mega.png`), sprite.url);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', dir, 'claydol-mega.png')));
				}
			}
		}
	});
	it('uses matching front and back BW sprites for custom Furfrou trims', () => {
		for (const trim of ['Heart', 'Star', 'Diamond', 'Debutante', 'Matron', 'Dandy', 'La Reine', 'Kabuki', 'Pharaoh']) {
			const id = trim === 'La Reine' ? 'furfroulareine' : `furfrou${trim.toLowerCase()}`;
			const front = staticSpriteData(`Furfrou-${trim}`, true, {gen: 9});
			assert(front.url.includes(`/sprites/gen5/furfrou-${id.slice(7)}.png`), front.url);
			assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites/gen5', `furfrou-${id.slice(7)}.png`)));
			const back = staticSpriteData(`Furfrou-${trim}`, false, {gen: 9});
			assert(back.url.includes(`/sprites/gen5-back/furfrou-${id.slice(7)}.png`), back.url);
		}
	});

	it('should process a bunch of messages properly', () => {
		let battle = new Battle({
			debug: true,
			log: [
				"|init|battle",
				"|title|FOO vs. BAR",
				"|j|FOO",
				"|j|BAR",
				"|request|",
				"|player|p1|FOO|169",
				"|player|p2|BAR|265",
				"|teamsize|p1|6",
				"|teamsize|p2|6",
				"|gametype|singles",
				"|gen|7",
				"|tier|[Gen 7] Random Battle",
				"|rated|",
				"|seed|",
				"|rule|Sleep Clause Mod: Limit one foe put to sleep",
				"|rule|HP Percentage Mod: HP is shown in percentages",
				"|",
				"|start",
				"|switch|p1a: Leafeon|Leafeon, L83, F|100/100",
				"|switch|p2a: Gliscor|Gliscor, L77, F|242/242",
				"|turn|1",
			],
		});

		let p1 = battle.sides[0];
		let p2 = battle.sides[1];

		assert(p1.name === 'FOO');
		let p1leafeon = p1.pokemon[0];
		assert(p1leafeon.ident === 'p1: Leafeon');
		assert(p1leafeon.details === 'Leafeon, L83, F');
		assert(p1leafeon.hp === 100);
		assert(p1leafeon.maxhp === 100);
		assert(p1leafeon.isActive());
		assert.deepEqual(p1leafeon.moveTrack, []);

		assert(p2.name === 'BAR');
		let p2gliscor = p2.pokemon[0];
		assert(p2gliscor.ident === 'p2: Gliscor');
		assert(p2gliscor.details === 'Gliscor, L77, F');
		assert(p2gliscor.hp === 242);
		assert(p2gliscor.maxhp === 242);
		assert(p2gliscor.isActive());
		assert.deepEqual(p2gliscor.moveTrack, []);

		for (const line of [
			"|",
			"|switch|p2a: Kyurem|Kyurem-White, L73|303/303",
			"|-ability|p2a: Kyurem|Turboblaze",
			"|move|p1a: Leafeon|Knock Off|p2a: Kyurem",
			"|-damage|p2a: Kyurem|226/303",
			"|-enditem|p2a: Kyurem|Leftovers|[from] move: Knock Off|[of] p1a: Leafeon",
			"|",
			"|upkeep",
			"|turn|2",
			"|inactive|Time left: 150 sec this turn | 740 sec total",
		]) {
			battle.add(line);
		}

		assert(!p2gliscor.isActive());
		let p2kyurem = p2.pokemon[1];
		assert(p2kyurem.ident === 'p2: Kyurem');
		assert(p2kyurem.details === 'Kyurem-White, L73');
		assert(p2kyurem.hp === 226);
		assert(p2kyurem.maxhp === 303);
		assert(p2kyurem.isActive());
		assert(p2kyurem.item === '');
		assert(p2kyurem.prevItem === 'Leftovers');

		assert.deepEqual(p1leafeon.moveTrack, [['Knock Off', 1]]);
	});
});

describe('Illusion roster tracking', () => {
	it('recognizes all Illusion-capable forms without guessing a decoy', () => {
		for (const species of ['Zoroark', 'Zoroark-Hisui', 'Meowscarada']) {
			const battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles']});
			const side = battle.p1;
			side.totalPokemon = 3;

			const faintedDisguise = side.addPokemon('', '', 'Garchomp, M');
			const decoy = side.addPokemon('', '', 'Lucario, M');
			const illusionUser = side.addPokemon('', '', `${species}, M`);

			faintedDisguise.ident = 'p1: Disguise';
			faintedDisguise.name = 'Disguise';
			faintedDisguise.searchid = 'p1: Disguise|Garchomp, M';
			faintedDisguise.fainted = true;
			faintedDisguise.hp = 0;

			side.addPokemon('Disguise', 'p1: Disguise', 'Garchomp, M');

			assert.equal(illusionUser.fainted, true, `${species} should receive the Illusion faint`);
			assert.equal(decoy.fainted, false, `${species} should not mark a decoy as fainted`);
			battle.destroy();
		}
	});
});

describe('Team Builder sprites', () => {
	it('uses one mutually exclusive normal or shiny sprite layer', () => {
		const shinySprite = Dex.getTeambuilderSprite({species: 'Lucario-Mega-Z', shiny: true}, 9);
		assert.match(shinySprite, /background-image:url\([^,]+\);/);
		assert(shinySprite.includes('/sprites/gen5-shiny/lucario-megaz.png'));
		assert(!shinySprite.includes('/sprites/gen5/lucario-megaz.png'));

		const normalSprite = Dex.getTeambuilderSprite({species: 'Lucario-Mega-Z'}, 9);
		assert.match(normalSprite, /background-image:url\([^,]+\);/);
		assert(normalSprite.includes('/sprites/gen5/lucario-megaz.png'));
		assert(!normalSprite.includes('/sprites/gen5-shiny/lucario-megaz.png'));
	});

	it('uses restored Togekiss shiny Team Builder art', () => {
		const sprite = Dex.getTeambuilderSprite({species: 'Togekiss', shiny: true}, 9);
		assert(sprite.includes('/sprites/dex-shiny/togekiss.png'), sprite);
		assert(fs.statSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites/dex-shiny/togekiss.png')).size > 0);
	});

	it('prefers supplied custom shiny art in modern Team Builder teams', () => {
		for (const species of ['Charizard', 'Blastoise', 'Gardevoir', 'Magearna']) {
			const sprite = Dex.getTeambuilderSprite({species, shiny: true}, 9);
			assert(sprite.includes('/sprites/gen5-shiny/'), `${species} should use supplied shiny art`);
			assert(!sprite.includes('/sprites/dex-shiny/'), `${species} should not replace supplied art`);
		}
	});

	it('fits Espeon supplied shiny art inside the Team Builder canvas', () => {
		const sprite = Dex.getTeambuilderSprite({species: 'Espeon', shiny: true}, 9);
		assert(sprite.includes('/sprites/gen5-shiny/espeon.png'), sprite);
		require('./helpers/assert-logical-sprite.cjs').tile(Dex.getTeambuilderSpriteData({species:'Espeon',shiny:true},9));
	});

	it('constrains oversized Team Builder sprites', () => {
		for (const species of ['Hydreigon','Feraligatr','Lapras-Gmax']) require('./helpers/assert-logical-sprite.cjs').tile(Dex.getTeambuilderSpriteData({species},5));
	});

	it('resolves all Reborn trainer avatars to local client assets', () => {
		const avatars = [
			'adrienn', 'alainalt', 'amaria', 'amelia', 'asriel', 'aurora', 'charlotte', 'florinia', 'geara', 'julia',
			'lin', 'radomus', 'saphira', 'sirius', 'shiv', 'shivalt', 'taka', 'titania', 'tyrant', 'zetta',
		];
		const avatarPicker = fs.readFileSync(path.join(
			__dirname, '..', 'play.pokemonshowdown.com', 'js', 'panel-popups.js'
		), 'utf8');
		for (const avatar of avatars) {
			assert.equal(Dex.resolveAvatar(avatar), `/sprites/trainers/${avatar}.png`);
			assert(fs.existsSync(path.join(__dirname, '..', 'play.pokemonshowdown.com', 'sprites', 'trainers', `${avatar}.png`)));
			const canonical = Dex.canonicalRebornAvatar(avatar);
            if (canonical !== avatar) {
                assert(Dex.getRebornAvatars().some(row => row.id === canonical));
                assert(!avatarPicker.includes(`['${avatar}',`), `${avatar} must not duplicate the Reborn choice in Basic`);
            } else {
                assert(avatarPicker.includes(`['${avatar}',`), `${avatar} should remain in Basic`);
            }
		}
	});

	it('groups Meteor portraits together and preserves duplicate saved aliases', () => {
        const rows = Dex.getRebornAvatars();
        assert.equal(rows.length, 62);
        for (const id of ['zero', 'reborn-zero']) {
            const file = '/sprites/trainers/' + id + '.png';
            assert.equal(Dex.resolveAvatar(id), file);
            assert.equal(Dex.getRebornAvatarGroup(rows.find(row => row.id === id)), 'meteor');
            assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com', file)));
        }
        assert.equal(new Set(rows.map(row => row.id)).size, 62);
        for (const id of ['reborn-taka', 'reborn-sirius', 'reborn-sigmund', 'reborn-lin-young', 'reborn-ace-hearts']) {
            assert.equal(Dex.getRebornAvatarGroup(rows.find(row => row.id === id)), 'meteor');
        }
        assert.equal(Dex.canonicalRebornAvatar('taka'), 'reborn-taka');
        assert.equal(Dex.canonicalRebornAvatar('reborn-taka-vagrant'), 'reborn-taka');
        assert.equal(Dex.resolveAvatar('reborn-taka-vagrant'), '/sprites/trainers/reborn-taka-vagrant.png');
        assert.equal(Dex.canonicalRebornAvatar('alainalt'), 'alainalt');
    });

    it('keeps opponent-facing Rotom sprites readable in battle', () => {
		const sprite = Dex.getSpriteData('Rotom-Wash', true, {gen: 9});
		require('./helpers/assert-logical-sprite.cjs')(sprite,'Rotom-Wash',true);
		assert(sprite.url.split('?')[0].endsWith('/sprites/gen5ani/rotom-wash.gif'));
	});

	it('uses static custom Magnezone shinies without disabling normal animation', () => {
		const animationData = require('../play.pokemonshowdown.com/data/pokedex-mini.js').BattlePokemonSprites.magnezone;
		global.BattlePokemonSprites.magnezone = animationData;
		try {
			assert(Dex.getSpriteData('Magnezone', true, {gen: 9}).url.endsWith('/sprites/gen5ani/magnezone.gif'));
			assert(Dex.getSpriteData('Magnezone', false, {gen: 9}).url.endsWith('/sprites/gen5ani-back/magnezone.gif'));
			assert(Dex.getSpriteData('Magnezone', true, {gen: 9, shiny: true}).url.endsWith('/sprites/gen5-shiny/magnezone.png'));
			assert(Dex.getSpriteData('Magnezone', false, {gen: 9, shiny: true}).url.endsWith('/sprites/gen5-back-shiny/magnezone.png'));
		} finally {
			delete global.BattlePokemonSprites.magnezone;
		}
	});

	it('uses the supplied Sylveon shinies without changing normal animation', () => {
		const animationData = require('../play.pokemonshowdown.com/data/pokedex-mini.js').BattlePokemonSprites.sylveon;
		global.BattlePokemonSprites.sylveon = animationData;
		try {
			assert(Dex.getSpriteData('Sylveon', true, {gen: 9}).url.endsWith('/sprites/gen5ani/sylveon.gif'));
			assert(Dex.getSpriteData('Sylveon', false, {gen: 9}).url.endsWith('/sprites/gen5ani-back/sylveon.gif'));
			assert(Dex.getSpriteData('Sylveon', true, {gen: 9, shiny: true}).url.endsWith('/sprites/gen5-shiny/sylveon.png'));
			assert(Dex.getSpriteData('Sylveon', false, {gen: 9, shiny: true}).url.endsWith('/sprites/gen5-back-shiny/sylveon.png'));
		} finally {
			delete global.BattlePokemonSprites.sylveon;
		}
	});

	it('uses all supplied Tinkaton normal and shiny battle sprites', () => {
		for (const front of [true, false]) {
			for (const shiny of [false, true]) {
				const sprite = Dex.getSpriteData('Tinkaton', front, {gen: 9, shiny, noScale: true});
				const directory = front ? (shiny ? 'gen5-shiny' : 'gen5') : (shiny ? 'gen5-back-shiny' : 'gen5-back');
				assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/tinkaton.png`));
				assert.equal(sprite.w, front ? 144 : 180);
				assert.equal(sprite.h, front ? 148 : 152);
			}
		}
	});

	it('uses the supplied BW battle sprites for Froslass, Abysseon, and Divineon', () => {
		for (const species of ['Froslass', 'Abysseon', 'Divineon']) {
			for (const front of [true, false]) {
				for (const shiny of [false, true]) {
					const sprite = staticSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = front ? (shiny ? 'gen5-shiny' : 'gen5') : (shiny ? 'gen5-back-shiny' : 'gen5-back');
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${species.toLowerCase()}.png`), sprite.url);
					assert.equal(sprite.w, 192);
					assert.equal(sprite.h, 192);
				}
			}
		}
	});

	it('removes repurposed Alt forms while preserving base and Mega sprites', () => {
		for (const species of ['Bellibolt-Alt', 'Dusknoir-Alt', 'Luxray-Deso']) {
			const id = toID(species);
			assert(!global.BattlePokedex[id], `${species} must not remain a separate species record`);
			if (global.BattleAliases[id]) {
				assert.equal(Dex.species.get(species).id, toID(global.BattleAliases[id]));
			} else {
				assert.equal(Dex.species.get(species).exists, false);
			}
		}
		const dusknoirTeamBuilder = Dex.getTeambuilderSpriteData({species: 'Dusknoir'});
		assert.equal(dusknoirTeamBuilder.spriteDir, 'sprites/gen5');
		assert.equal(dusknoirTeamBuilder.spriteid, 'dusknoir');
		const cases = [
			['Bellibolt-Mega', 'bellibolt-mega.png', 152, 172, 150, 168],
			['Dusknoir', 'dusknoir.png', 170, 148, 126, 134],
			['Luxray-Mega', 'luxray-mega.png', 192, 192, 192, 192],
		];
		for (const [species, filename, frontWidth, frontHeight, backWidth, backHeight] of cases) {
			for (const front of [true, false]) {
				for (const shiny of [false, true]) {
					const sprite = Dex.getSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = (species === 'Dusknoir' && !shiny ? 'gen5ani' : 'gen5') + (front ? '' : '-back') + (shiny ? '-shiny' : '');
					const asset = species === 'Dusknoir' && !shiny ? filename.replace('.png', '.gif') : filename;
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${asset}`), sprite.url);
					const actual = require('image-size')(fs.readFileSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, asset)));
					assert.equal(sprite.w, actual.width);
					assert.equal(sprite.h, actual.height);
				}
			}
		}
	});

	it('uses BW Mightyena and Mightyena-Deso sprites for normal and shiny art', () => {
		for (const [species, filename] of [
			['Mightyena', 'mightyena.png'],
			['Mightyena-Deso', 'mightyena-deso.png'],
		]) {
			for (const front of [true, false]) {
				for (const shiny of [false, true]) {
					const sprite = staticSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = front ? (shiny ? 'gen5-shiny' : 'gen5') : (shiny ? 'gen5-back-shiny' : 'gen5-back');
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`), sprite.url);
					assert.equal(sprite.w, 192);
					assert.equal(sprite.h, 192);
				}
			}
			for (const shiny of [false, true]) {
				const teamBuilderSprite = Dex.getTeambuilderSpriteData({species, shiny});
				assert.equal(teamBuilderSprite.spriteDir, 'sprites/gen5');
				assert.equal(teamBuilderSprite.spriteid, species === 'Mightyena' ? 'mightyena' : 'mightyena-deso');
				assert.equal(!!teamBuilderSprite.shiny, shiny);
				const teamBuilderCSS = Dex.getTeambuilderSprite({species, shiny});
				const spriteDir = shiny ? 'sprites/gen5-shiny' : 'sprites/gen5';
				assert(teamBuilderCSS.includes(`${spriteDir}/${teamBuilderSprite.spriteid}.png`));
			}
		}
	});

	it('uses all supplied Centiskorch and G-Max Centiskorch BW battle sprites', () => {
		for (const species of ['Centiskorch', 'Centiskorch-Gmax']) {
			const filename = species === 'Centiskorch-Gmax' ? 'centiskorch-gmax.png' : 'centiskorch.png';
			for (const front of [true, false]) {
				for (const shiny of [false, true]) {
					const sprite = Dex.getSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = front ? (shiny ? 'gen5-shiny' : 'gen5') : (shiny ? 'gen5-back-shiny' : 'gen5-back');
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`), sprite.url);
					assert.equal(sprite.w, 192);
					assert.equal(sprite.h, 192);
				}
			}
		}
	});

	it('uses the supplied Espeon BW shiny canvases at their natural size', () => {
		for (const front of [true, false]) {
			const sprite = Dex.getSpriteData('Espeon', front, {gen: 9, shiny: true, noScale: true});
			const directory = front ? 'gen5-shiny' : 'gen5-back-shiny';
			assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/espeon.png`), sprite.url);
			assert.equal(sprite.w, 192);
			assert.equal(sprite.h, 192);
		}
	});

	it('uses the Cofagrigus team preview size override for both sides', () => {
		for (const front of [true, false]) {
			const sprite = Dex.getSpriteData('Cofagrigus', front, {gen: 9, teamPreview: true});
			assert(sprite.w > 78, `${front ? 'front' : 'back'} Cofagrigus should be larger in preview`);
			assert(sprite.h > 53, `${front ? 'front' : 'back'} Cofagrigus should be larger in preview`);
		}
	});

	it('uses all supplied Typhlosion form sprites', () => {
		const cases = [
			['Typhlosion', 118, 152, 110, 140],
			['Typhlosion-Hisui', 116, 154, 112, 150],
		];
		for (const [species, frontWidth, frontHeight, backWidth, backHeight] of cases) {
			for (const front of [true, false]) {
				for (const shiny of [false, true]) {
					const sprite = Dex.getSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = (species === 'Typhlosion' && !shiny ? 'gen5ani' : 'gen5') + (front ? '' : '-back') + (shiny ? '-shiny' : '');
					const filename = species.toLowerCase() + (species === 'Typhlosion' && !shiny ? '.gif' : '.png');
					const actual = require('image-size')(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, filename));
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`));
					assert.equal(sprite.w, actual.width);
					assert.equal(sprite.h, actual.height);
				}
			}
		}
	});

	it('uses all supplied Tyrantrum normal and shiny sprites', () => {
		for (const front of [true, false]) {
			for (const shiny of [false, true]) {
				const sprite = staticSpriteData('Tyrantrum', front, {gen: 9, shiny, noScale: true});
				const directory = front ? (shiny ? 'gen5-shiny' : 'gen5') : (shiny ? 'gen5-back-shiny' : 'gen5-back');
				assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/tyrantrum.png`));
				assert.equal(sprite.w, front ? 140 : 158);
				assert.equal(sprite.h, front ? 148 : 152);
			}
		}
	});

	it('keeps Zoroark form and gender sprites separate', () => {
		const cases = [
			['Zoroark', 'zoroark.png', 'zoroark-f.png', 136, 128, 148, 130],
			['Zoroark-Hisui', 'zoroark-hisui.png', 'zoroark-hisui-f.png', 140, 182, 140, 156],
		];
		for (const [species, maleFile, femaleFile, frontWidth, frontHeight, backWidth, backHeight] of cases) {
			for (const gender of [undefined, 'F']) {
				const filename = gender === 'F' ? femaleFile : maleFile;
				for (const front of [true, false]) {
					for (const shiny of [false, true]) {
						const sprite = staticSpriteData(species, front, {gen: 9, gender, shiny, noScale: true});
						const directory = front ? (shiny ? 'gen5-shiny' : 'gen5') : (shiny ? 'gen5-back-shiny' : 'gen5-back');
						assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`));
						assert.equal(sprite.w, front ? frontWidth : backWidth);
						assert.equal(sprite.h, front ? frontHeight : backHeight);
					}
				}
			}
		}
	});

	it('uses the supplied Medicham and Mega Medicham female sprites', () => {
		const expectedFiles = {
			'Medicham-F': 'medichamf.png',
			'Medicham-Mega': 'medicham-mega.png',
		};
		for (const [species, filename] of Object.entries(expectedFiles)) {
			for (const front of [true, false]) {
				for (const shiny of [false, true]) {
					const sprite = Dex.getSpriteData(species, front, {gen: 9, shiny});
					const directory = front ? (shiny ? 'gen5-shiny' : 'gen5') : (shiny ? 'gen5-back-shiny' : 'gen5-back');
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`));
				}
			}
		}
	});

	it('keeps Scizor gender-specific sprites separate for normal and Mega forms', () => {
		const cases = [
			['Scizor', 'scizor.png', 'scizor-f.png'],
			['Scizor-Mega', 'scizormega.png', 'scizormega-f.png'],
		];
		for (const [species, maleFile, femaleFile] of cases) {
			for (const gender of [undefined, 'F']) {
				const filename = gender === 'F' ? femaleFile : maleFile;
				for (const front of [true, false]) {
					for (const shiny of [false, true]) {
						const sprite = staticSpriteData(species, front, {gen: 9, gender, shiny});
						const directory = front ? (shiny ? 'gen5-shiny' : 'gen5') : (shiny ? 'gen5-back-shiny' : 'gen5-back');
						assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`));
					}
				}
			}
		}
	});

	it('removes Aura Wheel Plus from Morpeko in the Team Builder', () => {
		Dex.species.get('Morpeko');
		assert(!('aurawheelplus' in global.BattleTeambuilderTable.learnsets.morpeko));
	});

	it('syncs Meowscarada abilities from the server data', () => {
		assert.deepEqual(Dex.species.get('Meowscarada').abilities, {
			0: 'Masquerade Bloom', 1: 'Protean', H: 'Perfect Illusion',
		});
	});

	it('shows the reviewed starter ability slots before and after Mega Evolution', () => {
		assert.deepEqual(Dex.species.get('Swampert-Mega').abilities, {
			0: 'Raging Current',
		});
		assert.deepEqual(Dex.species.get('Chesnaught-Mega').abilities, {
			0: 'Aegis Shield',
		});
		assert.deepEqual(Dex.species.get('Greninja').abilities, {
			0: 'Guardian Tide',
			1: 'Protean',
			H: 'Swift Swim',
			S: 'Battle Bond',
			E: 'Shadow Retainer',
		});
		assert.deepEqual(Dex.species.get('Delphox').abilities, {
			0: 'Guardian Flame',
			1: 'Magic Guard',
			H: 'Flame Body',
			S: 'Predestined End',
		});
	});

	it('adds Sludge Wave to Butterfree in the team builder', () => {
		assert(global.BattleTeambuilderTable.learnsets.butterfree.sludgewave);
	});

	it('keeps Feraligatr poison coverage legal in the team builder', () => {
		Dex.species.get('Feraligatr');
		const learnset = global.BattleTeambuilderTable.learnsets.feraligatr;
		for (const move of ['poisonfang', 'sludgebomb', 'sludgewave']) {
			assert(learnset[move], `Feraligatr should learn ${move}`);
		}
		for (const move of ['firefang', 'thunderfang']) {
			assert(!learnset[move], `Feraligatr should not learn ${move}`);
		}
	});

	it('syncs Golduck stats, abilities, and requested moves', () => {
		assert.deepEqual(Dex.species.get('Golduck').baseStats, {hp: 80, atk: 82, def: 78, spa: 115, spd: 80, spe: 90});
		assert.equal(Dex.species.get('Golduck').bst, 525);
		assert.deepEqual(Dex.species.get('Golduck').abilities, {
			0: 'Swift Swim',
			1: 'Still Waters',
			H: 'Competitive',
			S: 'Limitless',
		});
		const learnset = global.BattleTeambuilderTable.learnsets.golduck;
		for (const move of [
			'simplebeam', 'weatherball', 'futuresight', 'meditate', 'miracleeye', 'twinbeam', 'barrier', 'kinesis',
			'agility', 'aurasphere', 'aurorabeam', 'blizzard', 'calmmind', 'bulkup', 'skullbash', 'disable',
			'encore', 'eeriespell', 'flipturn', 'shockwave', 'chargebeam', 'zapcannon', 'psychicnoise',
			'topsyturvy', 'nastyplot', 'powergem',
		]) assert(learnset[move], `Golduck should learn ${move}`);
	});

	it('syncs the updated Zangoose and Seviper stat lines', () => {
		const zangoose = Dex.species.get('Zangoose');
		const seviper = Dex.species.get('Seviper');
		assert.deepEqual(zangoose.baseStats, {hp: 83, atk: 115, def: 75, spa: 60, spd: 68, spe: 94});
		assert.equal(zangoose.bst, 495);
		assert.deepEqual(Dex.species.get('Zangoose-Mega').baseStats,
			{hp: 83, atk: 120, def: 117, spa: 70, spd: 105, spe: 100});
		assert.deepEqual(Dex.species.get('Seviper-Mega').baseStats,
			{hp: 75, atk: 132, def: 113, spa: 100, spd: 110, spe: 65});
		assert.deepEqual(seviper.baseStats, {hp: 75, atk: 104, def: 74, spa: 100, spd: 68, spe: 84});
		assert.equal(seviper.bst, 505);
	});

	it('syncs the updated Flapple and Cetitan abilities', () => {
		assert.deepEqual(Dex.species.get('Flapple').abilities, {0: 'Levitate', 1: 'Hustle', H: 'Wind Rider'});
		assert.deepEqual(Dex.species.get('Cetitan').abilities, {0: 'Slush Rush', 1: 'Water Absorb', H: 'Glacial Mass'});
	});

	it('keeps recently supplied sprites inside the Team Builder frame', () => {
		for (const species of [
			'Blastoise', 'Blastoise-Mega', 'Feraligatr', 'Froslass', 'Gothitelle',
			'Hydreigon', 'Jolteon', 'Reuniclus', 'Sylveon', 'Clefable', 'Clefable-Mega',
			'Lopunny', 'Lopunny-Mega', 'Venusaur', 'Venusaur-Mega', 'Venusaur-Gmax',
			'Floette-Mega', 'Floette-Eternal', 'Meowscarada', 'Alakazam', 'Alakazam-Mega',
			'Volcarona', 'Magearna', 'Magearna-Mega',
		]) {
			for (const shiny of [false, true]) {
				const sprite = Dex.getTeambuilderSprite({species, shiny}, 5);
				assert(sprite.includes('/sprites/gen5'), `${species} should use the supplied Gen 5 sprite`);
				require('./helpers/assert-logical-sprite.cjs').tile(Dex.getTeambuilderSpriteData({species,shiny},5));
			}
		}
	});

	it('registers the supplied Clefable battle sprites', () => {
		for (const species of ['Clefable', 'Clefable-Mega']) {
			const filename = species === 'Clefable-Mega' ? 'clefable-mega.png' : 'clefable.png';
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = staticSpriteData(species, front, {gen: 9, shiny});
					const dir = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					assert(sprite.url.includes(`/sprites/${dir}/${filename}`), `${species} should use its supplied sprite`);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', dir, filename)));
				}
			}
		}
	});

	it('registers the supplied Lopunny and Mega Lopunny battle sprites', () => {
		const expected = {
			Lopunny: {filename: 'lopunny.png', front: {w: 106, h: 120}, back: {w: 108, h: 124}},
			'Lopunny-Mega': {filename: 'lopunny-mega.png', front: {w: 112, h: 126}, back: {w: 112, h: 128}},
		};
		for (const [species, data] of Object.entries(expected)) {
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = staticSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					const actual = require('image-size')(fs.readFileSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, data.filename)));
					const dimensions = {w: actual.width, h: actual.height};
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${data.filename}`), `${species} should use its supplied sprite`);
					assert.equal(sprite.w, dimensions.w);
					assert.equal(sprite.h, dimensions.h);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, data.filename)));
				}
			}
		}
	});

	it('registers the supplied Venusaur, Mega Venusaur, and G-Max Venusaur sprites', () => {
		const {Dex} = require('./helpers/isolated-dex.cjs')();
		const expected = {
			Venusaur: {filename: 'venusaur.png', front: {w: 152, h: 136}, back: {w: 162, h: 126}},
			'Venusaur-Mega': {filename: 'venusaur-mega.png', front: {w: 188, h: 148}, back: {w: 186, h: 144}},
			'Venusaur-Gmax': {filename: 'venusaur-gmax.png', front: {w: 192, h: 178}, back: {w: 188, h: 170}},
		};
		for (const [species, data] of Object.entries(expected)) {
			for (const gender of [undefined, 'F']) {
				for (const shiny of [false, true]) {
					for (const front of [false, true]) {
						const sprite = Dex.getSpriteData(species, front, {gen: 9, gender, shiny, noScale: true});
						const directory = `${species === 'Venusaur' && !shiny ? 'gen5ani' : 'gen5'}${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
						let filename = gender === 'F' ? data.filename.replace('.png', '-f.png') : data.filename;
						if (species === 'Venusaur' && !shiny) filename = gender === 'F' ? 'venusaur-f.gif' : 'venusaur.gif';
						const actual = require('image-size')(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, filename));
						const dimensions = {w: actual.width, h: actual.height};
						assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`), `${species} ${gender || 'M'} should use its supplied sprite`);
						assert.equal(sprite.w, dimensions.w);
						assert.equal(sprite.h, dimensions.h);
						assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, filename)));
					}
				}
			}
		}
	});

	it('registers the supplied Eelektross and Mega Eelektross battle sprites', () => {
		const expected = {
			Eelektross: {filename: 'eelektross.png', front: {w: 154, h: 118}, back: {w: 166, h: 124}},
			'Eelektross-Mega': {filename: 'eelektross-mega.png', front: {w: 174, h: 154}, back: {w: 192, h: 164}},
		};
		for (const [species, data] of Object.entries(expected)) {
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = staticSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${data.filename}`), `${species} should use its supplied sprite`);
					assert.equal(sprite.w, front ? data.front.w : data.back.w);
					assert.equal(sprite.h, front ? data.front.h : data.back.h);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, data.filename)));
				}
			}
		}
	});

	it('registers the supplied Floette-Mega and Floette-Eternal battle sprites', () => {
		const expected = {
			'Floette-Mega': {filename: 'floette-mega.png', front: {w: 176, h: 138}, back: {w: 166, h: 150}},
			'Floette-Eternal': {filename: 'floette-eternal.png', front: {w: 124, h: 134}, back: {w: 124, h: 134}},
		};
		for (const [species, data] of Object.entries(expected)) {
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = staticSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${data.filename}`), `${species} should use its supplied sprite`);
					assert.equal(sprite.w, front ? data.front.w : data.back.w);
					assert.equal(sprite.h, front ? data.front.h : data.back.h);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, data.filename)));
				}
			}
		}
	});

	it('registers the supplied Meowscarada battle sprites', () => {
		const expected = {
			Meowscarada: {filename: 'meowscarada.png', front: {w: 124, h: 164}, back: {w: 124, h: 164}, shinyBack: {w: 124, h: 166}},
		};
		for (const [species, data] of Object.entries(expected)) {
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = Dex.getSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					const dimensions = front ? data.front : (shiny ? data.shinyBack : data.back);
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${data.filename}`), `${species} should use its supplied sprite`);
					assert.equal(sprite.w, dimensions.w);
					assert.equal(sprite.h, dimensions.h);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, data.filename)));
				}
			}
		}
	});

	it('registers the supplied Oricorio battle sprites and stats for every form', () => {
		const expected = {
			Oricorio: {id: 'oricorio', front: {w: 160, h: 170}, back: {w: 160, h: 170}},
			'Oricorio-Pom-Pom': {id: 'oricorio-pompom', front: {w: 186, h: 122}, back: {w: 186, h: 118}},
			"Oricorio-Pa'u": {id: 'oricorio-pau', front: {w: 140, h: 136}, back: {w: 140, h: 136}},
			'Oricorio-Sensu': {id: 'oricorio-sensu', front: {w: 146, h: 118}, back: {w: 152, h: 116}},
		};
		for (const [species, data] of Object.entries(expected)) {
			assert.deepEqual(Dex.species.get(species).baseStats, {hp: 79, atk: 80, def: 75, spa: 98, spd: 75, spe: 93});
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = staticSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					const dimensions = front ? data.front : data.back;
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${data.id}.png`), `${species} should use its supplied sprite`);
					assert.equal(sprite.w, dimensions.w);
					assert.equal(sprite.h, dimensions.h);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, `${data.id}.png`)));
				}
			}
		}
	});

	it('registers the supplied Alakazam and Mega Alakazam battle sprites', () => {
		const expected = {
			Alakazam: {id: 'alakazam', front: {w: 128, h: 130}, back: {w: 152, h: 132}, shinyFront: {w: 144, h: 148}, shinyBack: {w: 168, h: 148}},
			'Alakazam-Mega': {id: 'alakazam-mega', front: {w: 178, h: 172}, back: {w: 152, h: 178}, shinyFront: {w: 182, h: 176}, shinyBack: {w: 158, h: 182}},
		};
		for (const [species, data] of Object.entries(expected)) {
			for (const gender of [undefined, 'F']) {
				for (const shiny of [false, true]) {
					for (const front of [false, true]) {
						const sprite = staticSpriteData(species, front, {gen: 9, gender, shiny, noScale: true});
						const directory = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
						const dimensions = front ? (shiny ? data.shinyFront : data.front) : (shiny ? data.shinyBack : data.back);
						const filename = `${data.id}${gender === 'F' ? '-f' : ''}.png`;
						assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`), `${species} ${gender || 'M'} should use its supplied sprite`);
						assert.equal(sprite.w, dimensions.w);
						assert.equal(sprite.h, dimensions.h);
						assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, filename)));
					}
				}
			}
		}
	});

	it('registers the supplied Volcarona battle sprites', () => {
		const data = {id: 'volcarona', front: {w: 152, h: 132}, back: {w: 148, h: 134}};
		for (const gender of [undefined, 'F']) {
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = staticSpriteData('Volcarona', front, {gen: 9, gender, shiny, noScale: true});
					const directory = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					const dimensions = front ? data.front : data.back;
					const filename = `${data.id}${gender === 'F' ? '-f' : ''}.png`;
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${filename}`), `Volcarona ${gender || 'M'} should use its supplied sprite`);
					assert.equal(sprite.w, dimensions.w);
					assert.equal(sprite.h, dimensions.h);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, filename)));
				}
			}
		}
	});

	it('registers the supplied Magearna and Mega Magearna battle sprites', () => {
		const expected = {
			Magearna: {filename: 'magearna.png', front: {w: 90, h: 128}, back: {w: 82, h: 128}},
			'Magearna-Mega': {filename: 'magearna-mega.png', front: {w: 164, h: 152}, back: {w: 190, h: 148}},
		};
		for (const [species, data] of Object.entries(expected)) {
			for (const shiny of [false, true]) {
				for (const front of [false, true]) {
					const sprite = staticSpriteData(species, front, {gen: 9, shiny, noScale: true});
					const directory = `gen5${front ? '' : '-back'}${shiny ? '-shiny' : ''}`;
					const dimensions = front ? data.front : data.back;
					assert(sprite.url.split('?')[0].endsWith(`/sprites/${directory}/${data.filename}`), `${species} should use its supplied sprite`);
					assert.equal(sprite.w, dimensions.w);
					assert.equal(sprite.h, dimensions.h);
					assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', directory, data.filename)));
				}
			}
		}
	});

	it('shows the added composite ability effects', () => {
		assert.match(Dex.abilities.get('Pollen Bloom').desc, /Aroma Veil protects/);
		assert(Dex.getAbilityEffects('pollenbloom').has('aromaveil'));
		assert.match(Dex.abilities.get('Territorial').desc, /first damaging enemy hit each turn heals 1\/16 HP and raises Defense/);
		assert.match(Dex.abilities.get('Lunar Dread').desc, /sleep/i);
		assert(Dex.abilities.get('Dishearten').exists);
		assert.equal(Dex.abilities.get('Dishearten').num, 11234);
		for (const part of ['dishearten', 'insomnia']) assert(Dex.getAbilityEffects('lunardread').has(part));
		assert(Dex.getAbilityEffects('atrocity').has('unboundblaze'));
		assert(!Dex.getAbilityEffects('atrocity').has('fireward'));
		assert(Dex.getAbilityEffects('atrocity').has('magmaarmor'));
		assert(!Dex.getAbilityEffects('atrocity').has('toughclaws'));
		assert(!Dex.getAbilityEffects('atrocity').has('moldbreaker'));
		assert(Dex.getAbilityEffects('ancientbloom').has('pollenbloom'));
		assert.match(Dex.abilities.get('Fortress Shell').desc, /all moves gain 10% accuracy/i);
		assert.match(Dex.abilities.get('Fortress Shell').desc, /reduces damage to allies by 25%/);
		assert.match(Dex.abilities.get('Fortress Shell').shortDesc, /Stalwart/);
		assert.match(Dex.abilities.get('Burning Crown').desc, /Normal moves to Dragon/);
		assert.match(Dex.abilities.get('Burning Crown').desc, /one 20% attack-damage reduction/);
		assert.doesNotMatch(Dex.abilities.get('Burning Crown').desc, /Filter/);
		assert.doesNotMatch(Dex.abilities.get('Burning Crown').shortDesc, /Filter/);
		assert.match(Dex.abilities.get('Omen Edge').desc, /Embargo for two turns/);
		assert.doesNotMatch(Dex.abilities.get('Omen Edge').desc, /Tough Claws/);
		assert(!Dex.getAbilityEffects('omenedge').has('pressure'));
		assert(Dex.getAbilityEffects('omenedge').has('disastercall'));
		assert(!Dex.getAbilityEffects('omenedge').has('toughclaws'));
		assert(Dex.getAbilityEffects('fortressshell').has('stalwart'));
		assert(Dex.getAbilityEffects('fortressshell').has('shellarmor'));
		assert(!Dex.getAbilityEffects('lunardread').has('unaware'));
		assert(!Dex.getAbilityEffects('territorial').has('unnerve'));
		assert(Dex.getAbilityEffects('territorial').has('guarddog'));
		assert(Dex.getAbilityEffects('territorial').has('stamina'));
		assert(!Dex.getAbilityEffects('territorial').has('unaware'));
		assert(!Dex.getAbilityEffects('territorial').has('toughclaws'));
		assert(!Dex.getAbilityEffects('territorial').has('intimidate'));
		assert.match(Dex.abilities.get('Still Waters').desc, /Suppresses weather effects/);
		assert(Dex.getAbilityEffects('stillwaters').has('cloudnine'));
		assert(!Dex.getAbilityEffects('stillwaters').has('magicguard'));
		assert(Dex.getAbilityEffects('stillwaters').has('unaware'));
		assert(Dex.getAbilityEffects('fortressshell').has('friendguard'));
		assert(Dex.getAbilityEffects('burningcrown').has('unboundblaze'));
		assert(!Dex.getAbilityEffects('burningcrown').has('filter'));
		assert(Dex.getAbilityEffects('pollenbloom').has('thickfat'));
		assert(Dex.getAbilityEffects('toxicbloom').has('thickfat'));
	});

	it('keeps abilities on custom required-item Mega profiles', () => {
		const expected = {
			'Haxorus-Mega': 'Raging Overlord',
			'Emboar-Mega-Reborn': 'Heart of the Furnace',
			'Roserade-Mega': 'True Devotion',
			'Cinderace-Mega': 'Perfect Striker',
			'Clawitzer-Mega': 'Heavy Artillery',
			'Flygon-Mega-Z': 'Tremor',
			'Gallade-Mega-Azzy': 'Sacred Edge',
			'Gardevoir-Void-Mega': 'Envious Shadow',
			'Gardevoir-Mega-Z': 'Argent Devotion',
			'Lucario-Mega-Z': 'Aura Precision',
			'Scolipede-Mega-Azzy': 'Venom Bastion',
			'Chimecho-Mega-Y': 'Haunted Chime',
			'Meganium-Mega-Y': 'Solar Eruption',
			'Charizard-Mega-X-Alt': 'Atrocity',
			'Alakazam-Mega-Alt': 'Perfect Foresight',
			'Ledian-Mega': 'Star Boxer',
			'Ariados-Mega': 'Silken Decoy',
			'Banette-Mega-Z': 'Cursed Armament',
			'Arbok-Mega-X': 'Neurotoxin',
			'Arbok-Mega-Y': 'Pattern Shift',
		};
		for (const [speciesName, ability] of Object.entries(expected)) {
			assert.equal(Dex.species.get(speciesName).abilities[0], ability, `${speciesName} ability`);
		}
	});

	it('exposes the updated Mega Banette Z stats', () => {
		assert.deepEqual(Dex.species.get('Banette-Mega-Z').baseStats, {
			hp: 75, atk: 105, def: 90, spa: 107, spd: 81, spe: 151,
		});
	});

	it('keeps Banette coverage legal in the team builder', () => {
		Dex.species.get('Banette');
		const learnset = global.BattleTeambuilderTable.learnsets.banette;
		assert(learnset, 'Banette should have a Team Builder learnset');
		for (const move of ['magnetbomb', 'mirrorshot', 'ancientpower']) {
			assert(move in learnset, `Banette should learn ${move}`);
		}
		for (const move of ['flashcannon', 'bittermalice', 'eeriespell']) assert(!(move in learnset), move);
	});
});

describe('Text parser', () => {
	it('should process messages correctly', () => {
		let parser = new BattleTextParser();

		assert.equal(parser.extractMessage(`|-activate|p2a: Cool.|move: Skill Swap|Speed Boost|Cute Charm|[of] p1a: Speedy`), `[The opposing Cool.'s Speed Boost]
[Speedy's Cute Charm]
  The opposing Cool. swapped Abilities with its target!
`);
		assert.equal(parser.extractMessage(`|-activate|p2a: Cool.|move: Skill Swap|p1a: Speedy|[ability]Speed Boost|[ability2]Cute Charm`), `[The opposing Cool.'s Speed Boost]
[Speedy's Cute Charm]
  The opposing Cool. swapped Abilities with its target!
`);
		assert.equal(parser.extractMessage(`|move|p2a: Palkia|Swagger|p1a: Shroomish
|-boost|p1a: Shroomish|atk|2
|-start|p1a: Shroomish|confusion
|-activate|p1a: Shroomish|confusion
|move|p1a: Shroomish|Power-Up Punch|p2a: Palkia
`), `
The opposing Palkia used **Swagger**!
  Shroomish's Attack rose sharply!
  Shroomish became confused!

  Shroomish is confused!
Shroomish used **Power-Up Punch**!
`);
	});
});


describe('Public gimmick counters', () => {
	it('reconstructs FFA counters, ignores malformed values, and resets on replay rewind', () => {
		const battle = new Battle({debug: true});
		battle.runMajor(['gametype', 'freeforall'], {});
		for (const id of ['p1', 'p2', 'p3', 'p4']) battle.runMajor(['gimmickcount', id, '0', '1'], {});
		battle.runMajor(['gimmickcount', 'p3', '1', '1'], {});
		assert.deepEqual(Object.values(battle.gimmickCounters).map(c => c.used), [0, 0, 1, 0]);
		battle.runMajor(['gimmickcount', 'p3', '-1', '1'], {});
		assert.equal(battle.gimmickCounters.p3.used, 1);
		battle.resetStep();
		assert.deepEqual(battle.gimmickCounters, {});
		battle.runMajor(['gimmickcount', 'p3', '0', '1'], {});
		assert.equal(battle.gimmickCounters.p3.used, 0);
		battle.destroy();
	});
	it('provides a visible text log for standalone replays', () => {
		const parser = new BattleTextParser();
		parser.parseArgsInner(['player', 'p1', 'Alice'], {});
		assert.match(parser.parseArgsInner(['gimmickcount', 'p1', '1', '1'], {}), /Alice: 1 gimmicks used \/ 0 remaining/);
	});
});
