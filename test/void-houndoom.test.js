'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {Dex} = require('./helpers/isolated-dex.cjs')();
describe('Void Houndoom', () => {
	for (const [id, name] of [['houndoomvoid','houndoom-void'], ['houndoomvoidmega','houndoomvoid-mega']]) {
		it(id + ' uses the supplied BW artwork in preview and battle', () => {
			assert.equal(Dex.species.get(id).spriteid, name);
			for (const gen of [5, 9]) for (const front of [true, false]) for (const shiny of [true, false]) {
				for (const teamPreview of [true, false]) {
					const sprite = Dex.getSpriteData(id, front, {gen, shiny, teamPreview});
					const file = 'sprites/gen5' + (front ? '' : '-back') + (shiny ? '-shiny' : '') + '/' + name + '.png';
					assert(sprite.url.includes(file), sprite.url);
					assert(fs.existsSync('play.pokemonshowdown.com/' + file));
					assert(sprite.h > 0 && sprite.w > 0);
				}
			}
		});
	}
	it('previews Dread Howl on the right Houndoom', () => {
		for (const species of ['Houndoom','Houndoom-Void']) {
			const results = Dex.getMegaMovePreviews('darkpulse', {species, item:'Houndoominite'});
			assert.equal(results.length, 1);
			assert.equal(results[0].move.name, 'Dread Howl');
		}
	});
});
