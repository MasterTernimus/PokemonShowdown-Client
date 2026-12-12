'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('play.pokemonshowdown.com/js/client-mainmenu.js', 'utf8');
function training() {
	const window = {};
	const Storage = {teams: [{name: '<team>', team: 'packed', gen: 9}], exportTeam: (s, gen) => s + gen};
	vm.runInNewContext(source.slice(source.indexOf('// Private, deterministic practice.')), {
		window, Room: {extend: proto => proto}, Storage, Dex: {getPokemonIcon: () => ''},
		BattleLog: {escapeHTML: text => text.replace(/</g, '&lt;')},
	});
	const room = window.TrainingRoom;
	const values = {};
	room.$ = key => ({
		html: value => {values[key] = value;},
		val: value => {values[key] = value;},
		hide: () => {},
		map: cb => ({get: () => [cb.call({value: key.includes('side-0') ? 'move 1 2' : 'switch 3'})]}),
	});
	room.requestTraining = state => {room.sent = state;};
	return {room, values};
}
describe('Training grounds', () => {
	it('offers the supported formats, example sets and saved team imports', () => {
		const {room, values} = training();
		room.renderSetup([{mode: 'doubles', id: 'gen9nofielddoublesbattle', name: 'Doubles'}, {mode: 'freeforall', name: 'FFA'}]);
		assert.match(values['.train-setup'], /Doubles/);
		assert.doesNotMatch(values['.train-setup'], /FFA|<team>/);
		assert.match(values['.train-setup'], /Heat Wave/);
		room.loadTeam({currentTarget: {value: '0', getAttribute: () => '1'}});
		assert.equal(values['[name=train1]'], 'packed9');
	});
	it('shows both sides, escapes log text and sends the chosen actions without mutating undo history', () => {
		const {room, values} = training();
		const side = {party: [{name: 'Mew', active: true, hp: 50, maxhp: 100, boosts: {}, effects: ['obsessionguard']}],
			options: [[{label: 'Tackle', choice: 'move 1'}]]};
		room.state = {history: [[['move 1'], ['move 1']]]};
		room.renderTurn({sides: [side, side], turn: 2, log: ['|-message|<test>'], limit: 40});
		assert.match(values['.train-game'], /Obsession 2\/3/);
		assert.match(values['.train-game'], /Blue Mew action/);
		assert.match(values['.train-game'], /Red Mew action/);
		assert.doesNotMatch(values['.train-game'], /<test>/);
		room.playTraining();
		assert.equal(JSON.stringify(room.sent.history[1]), '[["move 1 2"],["switch 3"]]');
		room.undoTraining();
		assert.equal(room.sent.history.length, 0);
		assert.equal(room.state.history.length, 1);
	});
});
