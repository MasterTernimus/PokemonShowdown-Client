'use strict';
const assert = require('assert').strict, fs = require('fs');
require('./battle.test');
require('../play.pokemonshowdown.com/js/battle-field-rules.js');
require('../play.pokemonshowdown.com/js/battle-field-tooltips.js');
const {BattleTooltips, ModifiableValue} = new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js', 'utf8') + '\nreturn {BattleTooltips, ModifiableValue};')();
const ids = ['blacktestament', 'unboundrefrain', 'vanishingact', 'nullpulse', 'logicpulse', 'solacepulse', 'shockdoctrine', 'coldshoulder', 'solarpledge', 'lunarpledge', 'ancestralwrath', 'steadfaststrike', 'rebelanthem', 'laurellash', 'heavenfall'];

describe('Reborn character move presentation', () => {
	let battle;
	function setup(species = 'Mew') {
		battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles',
			`|switch|p1a: User|${species}, L100|100/100`, '|switch|p2a: Foe|Mew, L100|100/100']});
		const p = battle.p1.active[0];
		const own = {speciesForme: species, ability: 'No Ability', baseAbility: 'No Ability', item: '', level: 100, hp: 100, maxhp: 100, status: '', moves: [], stats: {atk: 100, spa: 100, def: 100, spd: 100, spe: 100}};
		return {p, own, tips: new BattleTooltips(battle), value: () => new ModifiableValue(battle, p, own)};
	}
	afterEach(() => { battle?.destroy(); battle = null; });
	it('shows Ninjask Azure Sever using Flying on ties and Dark against Psychic', () => {
		global.BattleTypeChart = require('../play.pokemonshowdown.com/data/typechart').BattleTypeChart;
		const {tips, value} = setup('Ninjask');
		const move = Dex.moves.get('azuresever');
		assert.equal(tips.getMoveType(move, value())[0], 'Dark');
		for (const types of ['Grass', 'Normal']) {
			battle.p2.active[0].volatiles.typechange = ['typechange', types];
			assert.equal(tips.getMoveType(move, value())[0], 'Flying');
		}
		for (const [species, type] of [['Ninjask', 'Flying'], ['Scyther', 'Flying']]) {
			const preview = Dex.getMegaMovePreviews('Night Slash', {species, ability: 'Azure Flash'})[0];
			assert.equal(preview.move.type, type);
		}
	});
	it('previews both categories for Last Colour while keeping the wind flag', () => {
		const set = {species: 'Whimsicott', ability: 'Last Colour'};
		const preview = spread => Dex.getMegaMovePreviews('Fairy Wind', {...set, ...spread})[0].move;
		const special = preview({});
		assert.equal(special.id, 'severinggale');
		assert.equal(special.category, 'Special');
		assert(special.flags.adaptivecategory && special.flags.wind);
		assert.equal(preview({evs: {atk: 252}, ivs: {spa: 0}, nature: 'Adamant'}).category, 'Physical');
	});
	it('shows Shadow Passage for Crobat and Decidueye and keeps Leech Life unchanged', () => {
		for (const species of ['Crobat', 'Crobat-Alt', 'Decidueye', 'Decidueye-Alt']) {
			const set = {species, ability: 'Shadow Retainer'};
			assert.equal(Dex.getMegaMovePreviews('U-turn', set)[0].move.name, 'Shadow Passage');
			assert.equal(Dex.getMegaMovePreviews('Leech Life', set).length, 0);
		}
		assert(!Dex.moves.get('crimsondrain').exists);
	});
	for (const [name, first, other, target] of [
		['Farfetchd', 'Flying', 'Fighting', 'Rock'], ['Scyther', 'Flying', 'Dark', 'Psychic'],
		['Samurott', 'Fighting', 'Dark', 'Psychic'],
		['Samurott-Hisui', 'Water', 'Fighting', 'Normal'], ['Doublade', 'Ghost', 'Steel', 'Normal'],
		['Zangoose', 'Normal', 'Fighting', 'Rock'],
	]) {
		it('previews both Azure choices for ' + name, () => {
			global.BattleTypeChart = require('../play.pokemonshowdown.com/data/typechart').BattleTypeChart;
			const {tips, value} = setup(name);
			const preview = Dex.getMegaMovePreviews('Night Slash', {species: name, ability: 'Azure Flash'})[0].move;
			assert.equal(preview.type, first);
			assert(preview.shortDesc.includes(first + ' or ' + other));
			battle.p2.active[0].volatiles.typechange = ['typechange', target];
			assert.equal(tips.getMoveType(Dex.moves.get('azuresever'), value())[0], other);
		});
	}
	it('previews the leading Tri Attack beam from the visible foe typing', () => {
		global.BattleTypeChart = require('../play.pokemonshowdown.com/data/typechart').BattleTypeChart;
		const {tips, value} = setup();
		for (const [types, expected] of [['Bug/Steel', 'Fire'], ['Dragon/Ground', 'Ice'], ['Water/Flying', 'Electric'], ['Water', 'Normal'], ['Steel', 'Normal'], ['Ground', 'Normal'], ['Grass', 'Normal'], ['Ghost', 'Normal']]) {
			battle.p2.active[0].volatiles.typechange = ['typechange', types];
			assert.equal(tips.getMoveType(Dex.moves.get('triattack'), value())[0], expected);
		}
		assert.equal(Dex.moves.get('blacktestament').flags.bite, 1);
		assert.equal(Dex.moves.get('blacktestament').flags.tail, 1);
	});
	for (const id of ids) it(id + ' has concise text, search credit, and an animation', () => {
		const move = Dex.moves.get(id); assert(move.exists); assert(move.shortDesc.length <= 90);
		assert(require('../server-data-sync-manifest.json').snapshot.moves[id].signatureCharacters.length);
		const other = new Proxy({}, {get: () => ({anim() {}})});
		const animations = new Function('BattleOtherAnims', fs.readFileSync('play.pokemonshowdown.com/js/battle-animations-moves.js', 'utf8') + '\nreturn BattleMoveAnims;')(other);
		assert.equal(typeof animations[id]?.anim, 'function');
	});
	it('Black Testament shows current user typing and the stronger staged category', () => {
		const {p, tips, value} = setup('Seviper'); p.boosts.atk = 2;
		const [type, category] = tips.getMoveType(Dex.moves.get('blacktestament'), value());
		assert.equal(type, 'Poison'); assert.equal(category, 'Physical');
	});
	it('previews Aurora Beam and adaptive Magnet Bomb against the current foe', () => {
		global.BattleTypeChart = require('../play.pokemonshowdown.com/data/typechart').BattleTypeChart;
		const {p, tips, value} = setup();
		const foe = battle.p2.active[0];
		const shown = id => tips.getMoveType(Dex.moves.get(id), value());
		foe.volatiles.typechange = ['typechange', 'Dark'];
		assert.equal(shown('aurorabeam')[0], 'Fairy');
		foe.volatiles.typechange = ['typechange', 'Dragon'];
		assert.equal(shown('aurorabeam')[0], 'Ice');
		foe.volatiles.typechange = ['typechange', 'Water/Flying'];
		assert.deepEqual(shown('magnetbomb'), ['Electric', 'Special']);
		p.boosts.atk = 1;
		foe.addVolatile('smackdown');
		assert.deepEqual(shown('magnetbomb'), ['Steel', 'Physical']);
	});
	it('shows Black Testament in the correct type group without changing the shared move or its effect text', () => {
		const picker = require('./helpers/exclusive-move-picker.cjs')();
		const move = picker.Dex.moves.get('blacktestament');
		const row = Object.create(picker.BattleSearch.prototype);
		for (const [species, type] of [['Seviper', 'Poison'], ['Chandelure', 'Fire'], ['Honchkrow', 'Flying']]) {
			row.moveDisplaySet = {species, moves: [move.name], teraType: 'Steel'};
			const search = new picker.MoveSearch('move', 'gen9nofieldsinglesgame', row.moveDisplaySet);
			row.engine = {dex: picker.Dex, typedSearch: search};
			assert(search.filter(['move', move.id], [['type', type]]));
			assert(!search.filter(['move', move.id], [['type', 'Normal']]));
			for (const html of [row.renderMoveRow(move, 0, 0), row.renderMoveRowInner(move), row.renderTaggedMoveRow(move, 'Signature')]) {
				assert(html.includes('alt="' + type + '"'), species);
				assert(html.includes(move.shortDesc));
			}
		}
		for (const set of [null, {species: 'Unknown Pokémon', moves: []}]) {
			assert.equal(picker.Dex.getTeambuilderMoveDisplay(move, set), move);
		}
		assert.equal(move.type, 'Normal');
	});
	it('uses a type added to a single current type, and only active non-Stellar Tera overrides it', () => {
		const {p, tips, value} = setup('Chandelure');
		const move = Dex.moves.get('blacktestament');
		const shown = () => tips.getMoveType(move, value())[0];
		assert.equal(shown(), 'Fire');
		p.volatiles.typechange = ['typechange', 'Water'];
		p.volatiles.typeadd = ['typeadd', 'Grass'];
		assert.equal(shown(), 'Grass');
		p.terastallized = 'Steel';
		assert.equal(shown(), 'Steel');
		p.terastallized = 'Stellar';
		assert.equal(shown(), 'Grass');
	});
	it('colors the modern battle move button using the active user’s type', () => {
		const {p, own} = setup('Honchkrow');
		const script = fs.readFileSync('play.pokemonshowdown.com/js/panel-battle.js', 'utf8');
		const Panel = new Function('PSRoom', 'PSRoomPanel', 'ChatRoom', 'PS', 'preact', 'BattleTooltips', 'ModifiableValue',
			script + '\nreturn BattlePanel;')(class {}, class {}, class {}, {roomTypes: {}, updateRoomTypes() {}},
			require('preact'), BattleTooltips, ModifiableValue);
		const choices = {index: () => 0, current: {}, currentMoveRequest: () => ({moves: [{name: 'Black Testament'}]})};
		const button = () => Panel.prototype.renderMoveControls.call(
			{props: {room: {battle}}}, {side: {pokemon: [own]}}, choices
		)[0];
		assert.equal(button().attributes.type, 'Flying');
		p.terastallized = 'Steel';
		assert.equal(button().attributes.type, 'Steel');
	});
	it('previews Black Testament’s 1.2x power only on its four power fields', () => {
		const {p, own} = setup('Seviper');
		const move = {...Dex.moves.get('blacktestament'), type: 'Poison'};
		const control = {...move, id: 'control', name: 'Control'};
		for (const [field, factor] of [
			["Dragon's Den Terrain", 1.2], ['Short-Circuit Terrain', 1.2], ['New World Terrain', 1.2],
			['Starlight Arena Terrain', 1.2], ['Wasteland Terrain', 1], ['Corrosive Terrain', 1],
		]) {
			battle.pseudoWeather = [[field, 0, 0]];
			const base = BattleFieldTooltips.preview(battle, control, p, own, battle.p2.active[0]);
			const shown = BattleFieldTooltips.preview(battle, move, p, own, battle.p2.active[0]);
			assert.equal(shown.result.factor, base.result.factor * factor, field);
		}
	});
	it('Heavenfall shows the combined New World power, accuracy and reduced drop', () => {
		const {p, own, tips, value} = setup(); battle.pseudoWeather = [['New World Terrain', 0, 0]];
		const move = Dex.moves.get('heavenfall');
		const preview = BattleFieldTooltips.preview(battle, move, p, own, battle.p2.active[0]);
		assert.equal(preview.result.factor, 2.25); assert.equal(preview.result.move.accuracy, true);
		assert.deepEqual(preview.result.move.self.boosts, {spa: -1});
		assert.equal(tips.getMoveBasePower(move, 'Dark', value(), battle.p2.active[0]).value, 292.5);
	});
	for (const id of ['coldshoulder', 'steadfaststrike', 'ancestralwrath']) it(id + ' honestly displays conditional power as a range', () => {
		const {tips, value} = setup(), move = Dex.moves.get(id);
		const result = tips.getMoveBasePower(move, move.type, value(), battle.p2.active[0]);
		assert.equal(result.value, move.basePower); assert.equal(result.maxValue, id === 'ancestralwrath' ? 130 : 120);
	});
	it('forecasts Ancestral Wrath’s best STAB, Tera choice and known team count', () => {
		global.BattleTypeChart = require('../play.pokemonshowdown.com/data/typechart').BattleTypeChart;
		const {p, own, tips, value} = setup('Garchomp');
		const foe = battle.p2.active[0], move = Dex.moves.get('ancestralwrath');
		foe.volatiles.typechange = ['typechange', 'Steel'];
		assert.equal(tips.getMoveType(move, value())[0], 'Ground');
		foe.ability = 'Levitate';
		assert.equal(tips.getMoveType(move, value())[0], 'Dragon');
		foe.volatiles.typechange = ['typechange', 'Fairy'];
		p.terastallized = 'Steel';
		assert.equal(tips.getMoveType(move, value())[0], 'Steel');
		p.terastallized = 'Stellar';
		foe.ability = 'No Ability';
		foe.volatiles.typechange = ['typechange', 'Normal'];
		assert.equal(tips.getMoveType(move, value())[0], 'Dragon');
		p.side.totalPokemon = foe.side.totalPokemon = 1;
		const power = () => tips.getMoveBasePower(move, move.type, value(), foe).value;
		assert.equal(power(), 100);
		battle.add('|poke|p2|Clefable, L100|');
		battle.seekTurn(Infinity);
		foe.side.totalPokemon = 2;
		assert.equal(power(), 130);
		assert.equal(own.speciesForme, 'Garchomp');
	});
	it('pledges have compact readable condition labels', () => {
		const Sprite = new Function('$', 'window', fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') + '\nreturn PokemonSprite;')({easing: {}}, {});
		assert.deepEqual(Sprite.statusTable.solarpledge, ['Solar ready', 'good']);
		assert.deepEqual(Sprite.statusTable.lunarpledge, ['Lunar shield', 'good']);
	});
});
