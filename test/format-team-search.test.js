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
		['Free-For-All 3P', 'All Gen FFAs'], ['Free-For-All 4P', 'All Gen FFAs'], ['Multi', 'Multi Battles']]) {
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
	it('keeps 3P and 4P pickers separate with one field name and a separate favorite button', () => {
		const p = popup();
		for (const n of [3, 4]) {
			p.modeFilter = 'ffa' + n;
			const html = p.renderFormats();
			assert.equal(html.match(/name="selectFormat"/g).length, 1);
			assert(html.includes('value="gen9freeforall' + n + 'pflowergarden"'));
			assert.match(html, />Flower Garden<\/button><button name="toggleStar"/);
			assert.match(html, /<details open/);
		}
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

function teamPicker() {
	const code = read('mainmenu');
	const definition = code.slice(code.indexOf('var TeamPopup ='), code.indexOf('}, {\n\t\trenderTeam: function', code.indexOf('var TeamPopup =')));
	const formats = {
		gen9newworld: {name: '[Gen 9] New World', id: 'gen9newworld', isTeambuilderFormat: true, canUseRandomTeam: true},
		gen9garden: {name: '[Gen 9] Flower Garden'},
	};
	const teams = [
		{name: 'Other', team: '', format: 'gen9garden'},
		{name: 'New World Singles – Cut the Power vs Add', team: 'Blissey', format: 'gen9newworld'},
		{name: 'New World Singles - Safe Switches', team: 'Mew', format: 'gen9newworld'},
		{name: 'New World Singles - Both Clocks vs Enma', team: 'Hitmonchan', format: 'gen9newworld'},
		{name: 'My Plan - Round 2', team: '', format: 'gen9newworld', folder: 'A "test" <folder>'},
	];
	const escapeHTML = s => s.replace(/"/g, '&quot;').replace(/</g, '&lt;');
	const picker = new Function('Storage', 'BattleFormats', 'BattleLog', 'toID', definition + '});return TeamPopup;')
		.call({Popup: {extend: data => data}}, {teams}, formats, {escapeHTML, escapeFormat: id => formats[id].name}, toID);
	picker.$el = {html: value => { picker.html = value; }};
	picker.refreshTeams = function () { this.results = this.renderTeams(); };
	picker.initialize({format: 'gen9newworld@@@custom', team: '3'});
	return {picker, teams};
}

describe('Battle team picker', () => {
	it('shows the selection first, separates opponents and keeps the real storage indices', () => {
		const {picker, teams} = teamPicker();
		assert.match(picker.html, /This format <small>4/);
		assert.match(picker.html, /name="selectTeam" value="-1"/);
		assert.match(picker.results, /Matchups <small>2/);
		assert.match(picker.results, /General teams <small>1/);
		assert.match(picker.results, /value="3" aria-pressed="true".*Both Clocks<\/span><em>vs Enma/);
		assert(picker.results.indexOf('value="3"') < picker.results.indexOf('value="1"'));
		assert.match(picker.results, /A &quot;test&quot; &lt;folder>/);
		assert.doesNotMatch(picker.results, />Other<|>New World Singles/);
		assert(teams.every(t => !('id' in t)));
		assert.equal(teams[3].name, 'New World Singles - Both Clocks vs Enma');
	});
	it('keeps searches while changing scope, searches species and restores collapsed sections', () => {
		const {picker} = teamPicker();
		picker.collapsed.matches = true;
		picker.filterTeams({currentTarget: {value: 'enma hitmonchan'}});
		assert.match(picker.results, /data-key="matches" open/);
		assert.equal(picker.results.match(/name="selectTeam"/g).length, 1);
		picker.filterTeams({currentTarget: {value: 'garden'}});
		assert.match(picker.results, /No teams match/);
		picker.pickScope('all');
		assert.match(picker.results, /value="0".*Other/);
		picker.pickScope('format');
		picker.filterTeams({currentTarget: {value: ''}});
		assert.match(picker.results, /data-key="matches">/);
		picker.foldersToggle({currentTarget: {checked: false}});
		assert.doesNotMatch(picker.results, /folder:/);
		assert.match(picker.results, /My Plan - Round 2/);
	});
});
