'use strict';
const assert=require('assert').strict, fs=require('fs');
require('./battle.test');
global.BattleSearchIndex=require('../play.pokemonshowdown.com/data/search-index').BattleSearchIndex;
global.BattleSearchIndexOffset=require('../play.pokemonshowdown.com/data/search-index').BattleSearchIndexOffset;
global.BattleSearchIndexCount=require('../play.pokemonshowdown.com/data/search-index').BattleSearchIndexCount;
global.BattleTeambuilderTable=require('../play.pokemonshowdown.com/data/teambuilder-tables').BattleTeambuilderTable;
const {DexSearch}=new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-dex-search.js','utf8')+'\nreturn {DexSearch};')();

describe('Perfect Mega and trim picker', () => {
	it('shows the stone, typing, and visible BW art', () => {
		const {Dex} = require('./helpers/isolated-dex.cjs')();
		const s = Dex.species.get('umbreonperfect');
		assert(s.isMega);
		assert.deepEqual([...s.types], ['Dark', 'Ghost']);
		assert.equal(s.abilities[0], 'Eclipse Mirror');
		assert.deepEqual([...s.passives], ['innerfocus']);
		assert.deepEqual([...s.requiredItems], ['Umbreonite']);
		assert.equal(Dex.items.get('umbreonite').megaStone.Umbreon, s.name);
		assert(Dex.getItemIcon('Umbreonite').includes('umbreonite.svg'));
		const set = {species: 'Umbreon', ability: 'Defiant', item: 'Umbreonite'};
		const preview = Dex.getMegaMovePreview('Baddy Bad', set);
		assert.equal(preview.ability, 'Eclipse Mirror');
		assert.equal(preview.move.name, 'Midnight Reflection');
		assert.equal(preview.move.basePower, 90);
		assert.equal(preview.move.accuracy, 100);
		assert.equal(preview.move.pp, Dex.moves.get('baddybad').pp);
		assert.equal(Dex.getMegaMovePreview('Baddy Bad', {...set, item: 'Leftovers'}), null);
		for (const shiny of [true, false]) for (const front of [true, false]) for (const preview of [true, false]) {
			const sprite = Dex.getSpriteData(s.name, front, {gen: 5, shiny, teamPreview: preview, noScale: preview});
			assert(sprite.url.includes('/umbreon-perfect.png'));
			assert.equal(sprite.h, preview ? 72 : 96);
		}
	});
	for (const term of ['furf', 'furfrou', 'phara', 'la reine']) it('finds trims with ' + term, () => {
		const s = new DexSearch();
		s.setType('pokemon', 'gen9nofieldsinglesgame');
		s.find(term);
		const trims = s.results.filter(r => r[0] === 'pokemon' && r[1].startsWith('furfrou') && r[1] !== 'furfrou').map(r => r[1]);
		assert.equal(new Set(trims).size, term.startsWith('furf') ? 9 : 1);
	});
});

describe('Furfrou trim selection', () => {
	it('shows ten labeled choices from an existing trim and updates the ability slot', () => {
		const src = fs.readFileSync('play.pokemonshowdown.com/js/client-teambuilder.js', 'utf8');
		const popupSrc = src.slice(src.indexOf('var AltFormPopup ='), src.indexOf('})(window, jQuery);', src.indexOf('var AltFormPopup =')));
		const storage = {packTeam() { return ''; }, saveTeam() {}};
		const popup = new Function('Popup', 'DexSearch', 'BattleLog', 'Storage', 'applySilvallyVariant',
			popupSrc + '\nreturn AltFormPopup;').call({}, {extend: x => x}, DexSearch, {escapeHTML: String}, storage, () => {});
		let markup;
		const set = {species: 'Furfrou-Star', ability: 'Volt Absorb'};
		const room = {curTeam: {dex: Dex, gen: 9}, curSetList: [set], update() {},
			$() { return {eq: () => ({val() {}})}; }};
		popup.$el = {html(html) { markup = html; return {css() {}}; }};
		popup.close = () => {};
		popup.initialize({room, curSet: set, index: 0});
		assert.equal(markup.match(/name="setForm"/g).length, 10);
		assert(markup.includes('Star<small>Normal / Electric'));
		assert(markup.includes('Natural<small>Normal'));
		popup.setForm('Furfrou-Heart');
		assert.equal(set.species, 'Furfrou-Heart');
		assert.equal(set.ability, 'Magic Guard');
	});
});
