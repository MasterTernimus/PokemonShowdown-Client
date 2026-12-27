const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const client = path.resolve(__dirname, '../play.pokemonshowdown.com');

function loadDex(bundled) {
	const context = vm.createContext({Config: {}, Pokemon: class {}, BattlePokemonSprites: {}, BattlePokemonSpritesBW: {}});
	context.window = context;
	for (const [file, name] of [
		['pokedex', 'BattlePokedex'], ['abilities', 'BattleAbilities'], ['moves', 'BattleMovedex'], ['items', 'BattleItems'],
	]) {
		const dataContext = {exports: {}};
		vm.runInNewContext(fs.readFileSync(path.join(client, 'data', file + '.js'), 'utf8'), dataContext, {filename: file + '.js'});
		context[name] = JSON.parse(JSON.stringify(dataContext.exports[name]));
	}
	for (const script of bundled ? ['battledata'] : ['battle-dex-data', 'battle-dex']) {
		vm.runInContext(fs.readFileSync(path.join(client, 'js', `${script}.js`), 'utf8'), context);
	}
	return context.Dex;
}

describe('Server data synchronization', () => {
	for (const bundled of [false, true]) {
		describe(bundled ? 'browser bundle' : 'individual scripts', () => {
			let dex;
			before(() => { dex = loadDex(bundled); });

			it('shows 10 base PP for Quicksilver Spear and keeps Illuminate separate from Sublight', () => {
				assert.equal(dex.moves.get('quicksilverspear').pp, 10);
				assert(!dex.getAbilityEffects('radiantmalice').has('illuminate'));
				assert(!dex.abilities.get('radiantmalice').desc.includes('Illuminate'));
				assert(dex.abilities.get('radiantmalice').desc.includes('Sublight'));
				assert.match(dex.abilities.get('radiantmalice').desc, /light spear for 1\/12/);
				assert.doesNotMatch(dex.abilities.get('radiantmalice').desc, /Speed/);
			});

			it('previews Greed IF and copy signatures only with the matching ability', () => {
				for (const [species, ability, base, signature] of [
					['Marowak', 'Unconditional Love', 'Mimic', 'purelove'],
					['Marowak-Alola', 'Unconditional Love', 'Mimic', 'purelove'],
					['Clefable', 'Endless Pursuit', 'Counter', 'returntozero'],
					['Ledian', 'Star Platinum', 'Comet Punch', 'starbarrage'],
					['Dusknoir', 'The World', 'Mega Punch', 'roadroller'],
					['Spinda', 'Drunken Master', 'Dizzy Punch', 'stumblingfist'],
				]) {
					assert.equal(dex.getMegaMovePreview(base, {species, ability})?.move.id, signature);
					assert(!dex.getMegaMovePreview(base, {species, ability: 'No Ability'}));
				}
				assert(dex.getAbilityEffects('alchemistsight').has('emptylibrary'));
				assert.equal(dex.species.get('Espeon').abilities[1], 'Empty Library');
				assert.equal(dex.species.get('Kecleon').abilities[1], 'Adaptive Cycle');
				for (const species of ['Bisharp', 'Kecleon']) {
					assert(!Object.values(dex.species.get(species).abilities).includes('Unconditional Love'));
					assert(!dex.getMegaMovePreview('Mimic', {species, ability: 'Unconditional Love'}));
				}
				assert.match(dex.abilities.get('Unconditional Love').desc, /Full Bond/);
				assert.match(dex.moves.get('Pure Love').shortDesc, /Full Bond/);
			});
			it('shows Defiant inside Heavenly Restriction and the new standalone options', () => {
				assert(dex.getAbilityEffects('heavenlyrestriction').has('defiant'));
				assert.match(dex.abilities.get('heavenlyrestriction').desc, /Defiant gives \+2 Attack/);
				assert.equal(dex.species.get('Bisharp').abilities[0], 'Battle Armor');
				assert.equal(dex.species.get('Passimian').abilities.H, 'Scrappy');
			});
			it('selects Twin Stars by ability and preserves Delcatty’s other signature', () => {
				for (const [species, ability, base, signature] of [
					['Delcatty', 'Perfect Idol', 'Alluring Voice', 'starlitlie'],
					['Swanna', 'Perfect Idol', 'Alluring Voice', 'starlitlie'],
					['Persian', 'Final Cut', 'Dark Pulse', 'curtainfall'],
					['Delcatty', 'False Memories', 'Heal Pulse', 'mercysdebt'],
				]) {
					assert.equal(dex.getMegaMovePreview(base, {species, ability})?.move.id, signature);
				}
				assert(dex.getAbilityEffects('gildedgrace').has('technician'));
				assert(!dex.getMegaMovePreview('Alluring Voice', {species: 'Delcatty', ability: 'False Memories'}));
			});
			it('previews primary-type Lightfall and preserves both Scizor signatures', () => {
				for (const [species, type] of [['Heliolisk', 'Electric'], ['Jolteon', 'Electric'],
					['Zeraora', 'Electric'], ['Accelgor', 'Bug']]) {
					const set = {species, ability: 'Radiant Malice'};
					const result = dex.getMegaMovePreview('Swift', set);
					assert.equal(result.move.id, 'lightfall');
					assert.equal(result.move.type, type);
				}
				const scizor = {species: 'Scizor', ability: 'Perfect Construction', item: 'Scizorite'};
				assert.equal(dex.getMegaMovePreview('Flash Cannon', scizor).move.id, 'perfectsphere');
				assert.equal(dex.getMegaMovePreview('Bullet Punch', scizor).move.id, 'pincerjab');
				assert.equal(dex.getPendingMegaMove('Scizor-Mega', 'flashcannon', 'Flash Cannon').id, 'flashcannon');
				assert.equal(dex.getPendingMegaMove('Scizor-Mega', 'flashcannon', 'Perfect Sphere').id, 'perfectsphere');
			});
			it('offers both existing and Fallen Smile Mega signatures', () => {
				for (const [species, item, base, signature] of [
					['Audino', 'Audinite', 'Heal Pulse', 'mercysdebt'],
					['Audino', 'Audinite', 'Heal Bell', 'pulsechime'],
					['Delphox', 'Delphoxite', 'Future Sight', 'writtenfate'],
					['Delphox', 'Delphoxite', 'Mystical Fire', 'hexfire'],
				]) {
					assert.equal(dex.getMegaMovePreview(base, {species, item})?.move.id, signature, species + ' ' + base);
				}
			});

			it('matches the reviewed server snapshot, including newly added abilities', () => {
				const snapshot = require('../server-data-sync-manifest.json').snapshot;
				for (const kind of ['species', 'abilities', 'moves', 'items']) {
					for (const [id, expected] of Object.entries(snapshot[kind] || {})) {
						const actual = dex[kind].get(id);
						for (const [key, value] of Object.entries(expected)) {
							if (key === 'replaceAbilities') continue;
							// Item displays intentionally fall back to the full description when no short text exists.
							if (kind === 'items' && key === 'shortDesc' && !value) {assert.equal(actual[key], expected.desc || '', id);continue;}
							const normalize = data => key === 'isNonstandard' ? (kind === 'abilities' ? !!data : data || false) : JSON.parse(JSON.stringify(data));
							assert.deepEqual(normalize(actual[key]), normalize(key === 'name' && kind === 'moves' && id === 'superumdmove' ? 'Super U.M.D' : kind === 'abilities' && id === 'eldritchremedy' && key === 'name' ? 'Curious Medicine' : value), `${kind}.${id}.${key}`);
						}
					}
				}
				assert.equal(dex.species.get('Sylveon').abilities[1], 'Soothing Presence');
			});

			it('keeps Skeledirge-Aevian and Glimmora-Aevian selectable with current ability slots', () => {
				for (const name of ['Skeledirge-Aevian', 'Glimmora-Aevian']) {
					assert.equal(dex.species.get(name).tier, 'OU', name);
				}
				assert.equal(dex.species.get('Skeledirge-Aevian').abilities.H, 'Venom Canticle');
				assert.equal(dex.species.get('Glimmora-Aevian').abilities[0], 'Memory Leak');
			});

			it('publishes Soul Siphon with its unique custom number and generation', () => {
				assert.equal(dex.abilities.get('Soul Siphon').num, 11232);
				assert.equal(dex.abilities.get('Soul Siphon').gen, 9);
			});
			it('shows the separate Envious Shadow, Duskilate and Argent Devotion effects', () => {
				assert(dex.getAbilityEffects('argentdevotion').has('innerfocus'));
				assert(!dex.getAbilityEffects('argentdevotion').has('moldbreaker'));
				const effects = dex.getAbilityEffects('enviousshadow');
				for (const part of ['voidveil', 'misalignedstars', 'telepathy']) assert(effects.has(part), part);
				for (const part of ['moldbreaker', 'duskilate']) assert(!effects.has(part), part);
				assert.equal(dex.species.get('Gardevoir-Void-Mega').abilities[0], 'Envious Shadow');
			});

			it('matches the Kanto abilities and starter stat totals in the battle Dex', () => {
				for (const [id, total] of [['venusaur', 535], ['charizard', 535], ['blastoise', 535], ['charizardmegax', 635], ['meowscarada', 559]]) {
					assert.equal(dex.species.get(id).bst, total, id);
				}
				for (const [id, expected] of [['pollenbloom', ['thickfat', 'aromaveil']], ['sunsovereign', ['infernaldominion', 'whitesmoke']]]) {
					assert.deepEqual(Array.from(dex.getAbilityDisplayComponents(id)).sort(), expected.slice().sort(), id);
				}
				assert(!dex.getAbilityEffects('sunsovereign').has('intimidate'));
				assert(!dex.getAbilityEffects('pollenbloom').has('unaware'));
			});

			it('syncs mixed Poliwrath, Reservoir and Royal Scales components', () => {
				const p = dex.species.get('Poliwrath');
				assert.deepEqual(JSON.parse(JSON.stringify(p.abilities)), {0: 'Clinch', 1: 'Iron Fist', H: 'Swift Swim', S: 'Aevian Ascendance'});
				assert.equal(p.baseStats.atk, 95);
				assert.equal(p.baseStats.spa, 87);
				assert.equal(p.bst, 540);
				assert(dex.abilities.get('Reservoir').exists);
				for (const id of ['waterabsorb', 'gluttony']) assert(dex.getAbilityEffects('reservoir').has(id), id);
				assert(!dex.getAbilityEffects('royalscales').has('selfsufficient'));
				assert(!dex.abilities.get('Royal Scales').desc.includes('1/16'));
			});

			it('keeps signature selector previews compact without replacing full mechanics', () => {
				for (const id of ['searescuer', 'dreepyvanguard', 'groundingtail', 'updraft', 'currentcoil', 'stillwater']) {
					const ability = dex.abilities.get(id);
					assert(ability.shortDesc.length < 100, id);
					assert.notEqual(ability.shortDesc, ability.desc, id);
				}
				const ability = dex.abilities.get('dreepyvanguard');
				assert.equal(ability.shortDesc, 'Stalwart + Long Reach. First damaging Dragon Darts per entry breaks the matching screen.');
				assert(dex.getAbilityEffects('dreepyvanguard').has('longreach'));
				assert(!dex.getAbilityEffects('dreepyvanguard').has('technician'));
				assert(ability.desc.includes('after both darts finish'));
			});

			it('explains Soul Cremation while preserving its component identities', () => {
				const soul = dex.abilities.get('soulcremation');
				assert.equal(soul.shortDesc, 'Soul Siphon + Flame Body + World in Ashes.'); assert(dex.getAbilityDisplayComponents('soulcremation').includes('soulsiphon'));
				assert(!dex.getAbilityEffects('soulcremation').has('berserk'));
				assert.doesNotMatch(soul.desc, /Berserk|crossing half HP/i);
				for (const component of ['soulsiphon', 'flamebody', 'worldinashes']) {
					assert(dex.getAbilityEffects('soulcremation').has(component), component);
				}
				assert(dex.getAbilityEffects('malicewell').has('flamebody'));
				assert.match(dex.abilities.get('hauntedwick').shortDesc, /first opposing attack each entry/);
				assert.match(dex.abilities.get('hauntedwick').desc, /move aimed at it finishes.*miss, immunity or Protect/);
				assert.match(soul.desc, /30%.*burn|burn.*30%/);
				assert(dex.abilities.get('soulpyre').exists);
				assert.match(dex.abilities.get('soulpyre').shortDesc, /Infiltrator.*Ghost hits/);
			});

			if (process.env.PS_SERVER_SOURCE) it('matches every effective server display summary and full description', () => {
				const server = process.env.PS_SERVER_SOURCE;
				const authoritative = require(path.join(server, 'dist/sim/dex')).Dex;
				const display = require(path.join(server, 'dist/data/ability-display')).getAbilityDisplayComponents;
				let checked = 0;
				for (const ability of authoritative.abilities.all()) {
					if (!display(ability.id).length) continue;
					assert.equal(dex.abilities.get(ability.id).shortDesc, ability.shortDesc, ability.id + ' preview');
					assert.equal(dex.abilities.get(ability.id).desc, ability.desc, ability.id + ' full details');
					checked++;
				}
				assert(checked >= 375, 'includes all composite display entries');
			});

			it('preserves approved Wigglytuff, base Kingler and Gmax updates', () => {
				const plain = value => JSON.parse(JSON.stringify(value));
				const wigglytuff = dex.species.get('wigglytuff');
				assert.deepEqual(plain(wigglytuff.types), ['Normal', 'Fairy']);
				assert.deepEqual(plain(wigglytuff.baseStats), {hp: 150, atk: 50, def: 70, spa: 110, spd: 80, spe: 45});
				assert.deepEqual(plain(wigglytuff.abilities), {
					0: 'Fluffy',
					1: 'Competitive',
					H: 'Perfect Apple',
					S: 'Perfect Idol',
				});
				const learns = require(path.join(client, 'data/learnsets')).BattleLearnsets;
				assert(learns.wigglytuff.learnset.roar.includes('9M'));
				assert.deepEqual(plain(dex.species.get('kingler').types), ['Water', 'Steel']);
				assert.deepEqual(plain(dex.species.get('kingler').abilities), {0: 'Shell Armor', 1: 'Hyper Cutter', H: 'Shellcracker'});
				assert.deepEqual(plain(dex.species.get('kinglergmax').types), ['Water', 'Steel']);
				assert.deepEqual(plain(dex.species.get('kinglergmax').abilities), {0: 'Crushing Depths'});
				assert.match(dex.abilities.get('reinflate').desc, /Once per turn.*1\/4 max HP.*sound attack damages a foe directly.*active and alive/);
				assert.match(dex.abilities.get('reinflate').shortDesc, /1\/4/);
				assert.match(dex.abilities.get('titanpincer').desc, /Crabhammer and physical Steel moves use the higher of Attack or adjusted Defense.*positive Defense stage adds 15%/);
				assert(!dex.getAbilityEffects('titanpincer').has('hypercutter'));
				assert(dex.species.get('kingler').passives.includes('titanpincer'));
			});

			it('loads real Swalot-Pulse data and Anomaly Core routing', () => {
				const swalot = dex.species.get('swalotpulse');
				assert(swalot.exists);
				assert.deepEqual(JSON.parse(JSON.stringify(swalot.types)), ['Water', 'Poison']);
				assert.equal(swalot.bst, 630);
				assert.equal(swalot.abilities[0], 'Pulse Filtration');
				assert.equal(swalot.changesFrom, 'Swalot');
				assert.equal(dex.items.get('anomalycore').megaStone.Swalot, 'Swalot-Pulse');
				assert(dex.abilities.get('pulsefiltration').exists);
			});

			if (process.env.PS_SERVER_SOURCE) it('matches current batch species without applying blocked proposals', () => {
				const authoritative = require(path.join(process.env.PS_SERVER_SOURCE, 'dist/sim/dex')).Dex;
				for (const id of ['persian', 'kingdra', 'ampharos', 'ampharosmega', 'bellossom', 'corsola', 'octillery', 'slaking', 'swalotpulse', 'cameruptpulse', 'houndoom', 'houndoommega', 'victreebelmega', 'masquerain', 'miltank']) {
					for (const key of ['types', 'baseStats', 'abilities']) {
						assert.deepEqual(JSON.parse(JSON.stringify(dex.species.get(id)[key])), JSON.parse(JSON.stringify(authoritative.species.get(id)[key])), id + '.' + key);
					}
				}
				const learns = require(path.join(client, 'data/learnsets')).BattleLearnsets;
				assert(learns.octillery.learnset.trickroom);
			});

			it('loads actual Camerupt-Pulse stats, item routing, and preserves absent blocked forms', () => {
				const form = dex.species.get('cameruptpulse');
				assert(form.exists);
				assert.deepEqual(JSON.parse(JSON.stringify(form.types)), ['Fire', 'Ghost']);
				assert.deepEqual(JSON.parse(JSON.stringify(form.baseStats)), {hp: 1, atk: 10, def: 10, spa: 170, spd: 10, spe: 10});
				assert.equal(form.abilities[0], 'Pulse Eruption');
				assert.equal(dex.items.get('anomalycore').megaStone.Camerupt, 'Camerupt-Pulse');
				assert(dex.items.get('anomalycore').itemUser.includes('Camerupt'));
				for (const [id, types, stats, ability, bst] of [
					['avaluggpulse', ['Ice'], [105, 145, 210, 44, 140, 10], 'Pulse Blockade', 654],
					['magnezonepulse', ['Electric', 'Steel'], [100, 70, 145, 175, 120, 60], 'Pulse Triad', 670],
					['mrmimepulse', ['Ghost', 'Dark'], [85, 45, 110, 100, 140, 90], 'Pulse Bulwark', 570],
				]) {
					const species = dex.species.get(id);
					assert(species.exists, id);
					assert.deepEqual(JSON.parse(JSON.stringify(species.types)), types, id);
					assert.deepEqual(Object.values(JSON.parse(JSON.stringify(species.baseStats))), stats, id);
					assert.equal(species.abilities[0], ability, id);
					assert.equal(species.bst, bst, id);
				}
				const core = dex.items.get('anomalycore');
				for (const [base, form] of [['Avalugg', 'Avalugg-Pulse'], ['Avalugg-Hisui', 'Avalugg-Pulse'], ['Magnezone', 'Magnezone-Pulse'], ['Mr. Mime', 'Mr. Mime-Pulse']]) {
					assert.equal(core.megaStone[base], form);
					assert(core.itemUser.includes(base));
				}
				assert.equal(dex.abilities.get('holycow').num, 11226);
				assert.notEqual(dex.abilities.get('holycow').num, dex.abilities.get('agonyflame').num);
				assert(!dex.getAbilityEffects('nightmarepulse').has('infiltrator'));
				for (const component of ['hydrabond', 'levitate', 'clearbody']) assert(dex.getAbilityEffects('pulsetriad').has(component));
				const learns = require(path.join(client, 'data/learnsets')).BattleLearnsets;
				assert(learns.mrmime.learnset.darkpulse);
			});

			it('resolves assigned composite abilities and their component effects', () => {
				for (const [species, ability, components] of [
					['Reuniclus-Mega', 'Adaptive Power', ['hugepower', 'magicguard']],
					['Slowbro-Mega', 'Slow Clamp', ['shellarmor', 'analytic', 'owntempo']],
					['Muk-Pulse', 'Pulse Waste', ['protean', 'poisontouch', 'regenerator']],
				]) {
					assert.equal(dex.species.get(species).abilities[0], ability);
					const data = dex.abilities.get(ability);
					assert(data.exists, ability);
					assert(data.desc.length > 20, ability);
					for (const component of components) assert(dex.getAbilityEffects(data.id).has(component), `${ability}: ${component}`);
				}
			});

			it('offers the shared Mega Stones to their alternate-form users', () => {
				for (const [item, user, mega] of [
					['ampharosite', 'Ampharos-Aevian', 'Ampharos-Aevian-Mega'],
					['emboarite', 'Emboar-Reborn', 'Emboar-Mega-Reborn'],
					['froslassite', 'Froslass-Aevian', 'Froslass-Aevian-Mega'],
					['glalitite', 'Glalie-Aevian', 'Glalie-Aevian-Mega'],
					['reuniclusite', 'Reuniclus', 'Reuniclus-Mega'],
				]) {
					const data = dex.items.get(item);
					assert.equal(data.megaStone[user], mega, item);
					assert(data.itemUser.includes(user), item);
					assert(dex.species.get(mega).exists, mega);
				}
			});

			it('describes current ability triggers and charged-move effects', () => {
				assert.match(dex.abilities.get('temporalshift').desc, /turn after it uses a damaging move.*100(?: BP|-power) Future Sight/);
				assert.match(dex.abilities.get('adaptivecell').desc, /first move slot/);
				assert.match(dex.abilities.get('eclipsevision').desc, /first move slot/);
				assert.match(dex.abilities.get('schooling').desc, /Mold Breaker/);
				assert.doesNotMatch(dex.abilities.get('schooling').desc, /Filter/);
				assert.match(dex.abilities.get('venombastion').desc, /Stamina.*Bug moves receive STAB.*already-poisoned surviving foe/);
				assert.match(dex.moves.get('skullbash').desc, /20% less(?: attack)? damage/);
				assert.match(dex.moves.get('skullbash').desc, /(?:restores|heals the user by) 15%/);
				assert.match(dex.moves.get('cut').desc, /Steel-type.*Defense boosts/);
				assert.match(dex.moves.get('lifedew').desc, /Aqua Ring.*full HP/);
			});

			it('preserves ordinary move flags when adding tail classifications', () => {
				for (const id of ['aquatail', 'bodyslam', 'breakingswipe', 'brutalswing', 'doublehit', 'dragontail',
					'flipturn', 'heavyslam', 'irontail', 'poisontail', 'slam', 'tailslap']) {
					const move = dex.moves.get(id);
					assert.equal(move.flags.tail, 1, id);
					assert.equal(move.flags.contact, 1, id);
					assert.equal(move.flags.protect, 1, id);
				}
				assert.equal(dex.moves.get('poisontail').flags.slicing, 1);
				assert.equal(dex.moves.get('tailsmash').flags.tail, 1);
			});
		});
	}
});

describe('Iron Vise approved components', () => {
 for (const bundled of [false, true]) it((bundled ? 'bundle' : 'individual scripts') + ' adds Perfect Construction to Iron Vise', () => {
  const dex = loadDex(bundled);
  assert.deepEqual(Array.from(dex.getAbilityEffects('ironvise')).sort(), ['battlearmor', 'decoypincers', 'ironvise', 'perfectconstruction', 'toughclaws']);
  assert.deepEqual(Array.from(dex.species.get('Scizor-Mega').passives), ['intimidate']);
  assert(dex.abilities.get('ironvise').desc.includes('25%'));
  assert(!/Light Metal|Reforge|Factory|Technician/.test(dex.abilities.get('ironvise').desc));
  assert(/Perfect Sphere/.test(dex.abilities.get('ironvise').desc));
 });
});
