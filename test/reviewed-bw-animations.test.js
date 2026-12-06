'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const {Dex} = require('./helpers/isolated-dex.cjs')();

describe('standard static artwork for reviewed custom forms', () => {
	for (const species of [
		'Milotic-Aevian', 'Milotic-Terajuma', 'Arcanine-Aevian', 'Sneasler-Aevian', 'Greninja-Mega',
		'Clawitzer-Mega', 'Zangoose-Mega', 'Noctowl-Mega', 'Chandelure-Aevian', 'Gastrodon-Aevian',
		'Gardevoir-Mega-Z', 'Gardevoir-Void-Mega', 'Seviper-Mega',
	]) {
		it(`uses the normal static ${species} artwork`, () => {
			const prefs = Dex.prefs;
			try {
				Dex.prefs = key => key === 'bwgfx';
				for (const front of [false, true]) for (const shiny of [false, true]) {
					for (const teamPreview of [false, true]) {
						const sprite = Dex.getSpriteData(species, front, {gen: 9, shiny, teamPreview});
						const asset = sprite.url.split('/sprites/')[1].split('?')[0];
						if (species === 'Greninja-Mega' && !shiny) {
							assert.equal(asset, `gen5ani${front ? '' : '-back'}/za-greninjamega.gif`);
						} else {
							assert(asset.endsWith('.png'), asset);
						}
						assert(fs.existsSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', asset)), asset);
					}
				}
			} finally {
				Dex.prefs = prefs;
			}
		});
	}
});
