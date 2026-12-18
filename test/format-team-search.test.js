'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const toID = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
function read(file) {
	return fs.readFileSync('play.pokemonshowdown.com/js/client-' + file + '.js', 'utf8').replace(/\r/g, '');
}
function popup() {
	const code = read('mainmenu');
	const formats = {};
	for (const [mode, section] of [['Singles', 'AllGen Singles'], ['Doubles', 'AllGen Doubles'],
		['Free-For-All 3P', 'All Gen FFAs'], ['Multi', 'Multi Battles']]) {
		const name = '[Gen 9] ' + mode + ' Flower Garden';
		const id = toID(name);
		formats[id] = {id, name, section, subsection: 'Synthetic', effectType: 'Format', challengeShow: true};
	}
	const definition = code.slice(code.indexOf('var FormatPopup ='), code.indexOf('var TeamPopup ='));
	const instance = new Function('app', 'BattleFormats', 'BattleLog', 'toID', definition + '\nreturn FormatPopup;')
		.call({Popup: {extend: data => data}}, {supports: {}}, formats, {
			escapeHTML: s => s, escapeFormat: id => formats[id].name,
		}, toID);
	return Object.assign(instance, {data: {}, selectType: 'challenge', open: {}, search: '', starred: {}});
}

describe('Format picker and team library', () => {
	it('finds fields in any word order and reveals both levels without changing saved groups', () => {
		const p = popup();
		p.search = 'flower garden doubles';
		const html = p.renderFormats();
		assert.match(html, /Doubles Flower Garden/);
		assert.doesNotMatch(html, /Singles Flower Garden/);
		assert.equal(html.match(/<details open/g).length, 2);
		assert.deepEqual(p.open, {});
		p.search = '';
		assert.doesNotMatch(p.renderFormats(), /<details open/);
	});
	it('keeps favorites unique, respects visibility, and filters free-for-all separately', () => {
		const p = popup();
		p.starred.gen9singlesflowergarden = true;
		p.modeFilter = 'ffa';
		assert.match(p.renderFormats(), /Free-For-All 3P/);
		assert.doesNotMatch(p.renderFormats(), /Singles/);
		p.modeFilter = 'starred';
		assert.equal(p.renderFormats().match(/name="selectFormat"/g).length, 1);
		p.selectType = 'search';
		assert.match(p.renderFormats(), /No formats found/);
	});
	it('combines format, folder, name, nickname, species, item, ability and move without changing team indices', () => {
		const code = read('teambuilder');
		const teams = [
			{name: 'Test', team: 'Hypno|||forewarn|dreameater'},
			{name: 'Delta', folder: 'Rain', format: 'gen9doublesgarden', team: 'Siren|milotic|leftovers|prismscale|surf,icebeam'},
		];
		const rows = teams.map((_, index) => ({getAttribute: () => String(index), parentNode: {}}));
		let count, hidden;
		const body = code.slice(code.indexOf('filterTeamList: function'), code.indexOf('updatePersistence: function'));
		const view = new Function('Storage', 'toID', 'return ({' + body + '});')({teams}, toID);
		view.$ = selector => {
			if (selector === '.team-result-count') return {text: value => { count = value; }};
			if (selector === '.no-team-matches') return {prop: (_, v) => { hidden = v; }};
			return {length: rows.length, each: cb => rows.forEach(row => cb.call(row))};
		};
		view.curSearchVal = 'rain doubles Delta Siren milotic, Leftovers prism scale ICE BEAM';
		view.filterTeamList();
		assert.equal(count, '(1 of 2)');
		assert.equal(hidden, true);
		assert.deepEqual(rows.map(row => row.parentNode.hidden), [true, false]);
		view.curSearchVal = 'noSuchTeam';
		view.filterTeamList();
		assert.equal(count, '(0 of 2)');
		assert.equal(hidden, false);
		view.curSearchVal = '';
		view.filterTeamList();
		assert.equal(count, '(2)');
		assert.deepEqual(rows.map(row => row.parentNode.hidden), [false, false]);
	});
});
