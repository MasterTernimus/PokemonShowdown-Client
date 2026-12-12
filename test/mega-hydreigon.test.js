const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const loadDex = require('./helpers/isolated-dex.cjs');

describe('Mega Hydreigon client integration', () => {
	const context = loadDex();
	const {Dex} = context;
	it('exposes the approved form, stone, stats and passive together', () => {
		const species = Dex.species.get('Hydreigon-Mega');
		assert(species.exists && species.isMega);
		assert.deepEqual({...species.baseStats}, {hp: 92, atk: 130, def: 100, spa: 130, spd: 130, spe: 118});
		assert.equal(species.bst, 700);
		assert.equal(species.abilities[0], 'Expiration');
		assert.deepEqual([...species.passives], ['levitate']);
		assert(Dex.species.get('Hydreigon').otherFormes.includes(species.name));
		assert.equal(Dex.items.get('Hydreigonite').megaStone.Hydreigon, species.name);
		assert(!Dex.items.get('Hydreigonite').shortDesc.includes('Mega-X'));
		assert(!Dex.species.get('Hydreigon-Mega-X').exists);
	});
	it('shows the current components and charged follow-up description', () => {
		for (const id of ['hydrabond', 'berserk']) {
			assert(Dex.getAbilityEffects('expiration').has(id), id);
		}
		assert.deepEqual([...Dex.getAbilityEffects('abyssalrebirth')].sort(), ['abyssalrebirth', 'hydrabond', 'levitate']);
		const ability = Dex.abilities.get('Abyssal Rebirth');
		assert.equal(ability.name, 'Abyssal Rebirth');
		assert(!/heals|Reawakening/.test(ability.desc));
		assert(!Dex.getAbilityEffects('expiration').has('controlledfury'));
		assert(/100%, 50%, and 50%/.test(Dex.abilities.get('expiration').desc));
	});
	for (const shiny of [false, true]) for (const front of [false, true]) {
		it(`resolves the supplied ${shiny ? 'shiny' : 'normal'} ${front ? 'front' : 'back'} sprite`, () => {
			const dir = 'gen5' + (front ? '' : '-back') + (shiny ? '-shiny' : '');
			const sprite = Dex.getSpriteData('Hydreigon-Mega', front ? 1 : 0, {gen: 9, shiny});
			assert(sprite.url.includes(`/${dir}/hydreigon-mega.png`), sprite.url);
			// Both palettes have the same painted height after the battle cap.
			const size = front ? 116 : 111;
			assert.equal(sprite.w, size);
			assert.equal(sprite.h, size);
			const file = path.join(__dirname, '../play.pokemonshowdown.com/sprites', dir, 'hydreigon-mega.png');
			const png = fs.readFileSync(file);
			assert.equal(png.readUInt32BE(16), 192);
			assert.equal(png.readUInt32BE(20), 192);
		});
	}
	it('shows the Mega from default, custom and direct picker results', () => {
		const source = fs.readFileSync(path.join(__dirname, '../play.pokemonshowdown.com/js/battle-dex-search.js'), 'utf8');
		const Search = require('vm').runInContext(source + '\nDexSearch;', context);
		const rows = Search.prototype.filterPokemonPicker.call({dex: Dex, pickerOptions: {}, typedSearch: {searchType: 'pokemon'}}, [['pokemon', 'hydreigonmega']]);
		assert.equal(rows.length, 1);
		for (const pickerOptions of [{}, {customOnly:true}, {group:'mega'}]) {
			assert.equal(Search.prototype.pickerMatches.call({dex:Dex,pickerOptions}, 'hydreigonmega'), true);
		}
		assert.equal(Search.prototype.pickerMatches.call({dex:Dex,pickerOptions:{}}, 'hydreigon'), true);
		const items=Search.prototype.filterPokemonPicker.call({dex:Dex,pickerOptions:{},typedSearch:{searchType:'item'}}, [['item','hydreigonite'],['item','leftovers']]);
		assert.deepEqual(items,[['item','hydreigonite'],['item','leftovers']]);
	});
	for (const shiny of [false, true]) it(`uses the new artwork in the builder and party icon (shiny=${shiny})`, () => {
		const pokemon = {species: 'Hydreigon-Mega', shiny};
		assert(Dex.getTeambuilderSprite(pokemon).includes(`/gen5${shiny ? '-shiny' : ''}/hydreigon-mega.png`));
		assert(Dex.getPokemonIcon(pokemon).includes(`hydreigon-mega${shiny ? '-shiny' : ''}.png`));
	});
});
