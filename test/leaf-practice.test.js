'use strict';

const assert = require('assert').strict;
const fs = require('fs');
const vm = require('vm');
const code = fs.readFileSync('play.pokemonshowdown.com/js/client-mainmenu.js', 'utf8');
const challenge = vm.runInNewContext('({' + code.slice(code.indexOf('challenge: function (name, format, team)'),
	code.indexOf('refreshChallengeOptions: function ($form)')) + '}).challenge', {
	toID: name => name.toLowerCase().replace(/[^a-z0-9]/g, ''),
	BattleLog: {escapeHTML: s => s},
	Storage: {prefs: () => false},
});
function form(name) {
	let html;
	challenge.call({
		$: () => [], renderTeams: () => '', renderFormats: () => '',
		openChallenge: () => ({html: text => { html = text; }, find: () => []}),
		refreshChallengeOptions() {},
	}, name);
	return html;
}

describe('Leaf practice notice', () => {
	it('keeps all ordinary bot challenges free of training controls', () => {
		const text = form('AoLeaf');
		assert.doesNotMatch(text, /leafmode|read your moves/i);
		assert.doesNotMatch(form('Infellible'), /leafmode|read your moves/i);
		assert.doesNotMatch(text, /roll mood|choose a difficulty|read chance/i);
		assert.doesNotMatch(form('AnotherPlayer'), /leafmode|read your moves/i);
	});
});
