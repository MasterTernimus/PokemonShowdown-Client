const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const {GifReader} = require('omggif');
const {Dex} = require('./helpers/isolated-dex.cjs')();

describe('reviewed BW battle animations', () => {
	for (const species of [
		'Milotic-Aevian', 'Milotic-Terajuma', 'Arcanine-Aevian', 'Sneasler-Aevian', 'Greninja-Mega',
		'Clawitzer-Mega', 'Zangoose-Mega', 'Noctowl-Mega', 'Chandelure-Aevian', 'Gastrodon-Aevian',
	]) {
		it(`selects the installed ${species} art in battle and preview`, () => {
			const prefs = Dex.prefs;
			try {
				for (const preference of ['', 'noanim', 'nogif']) {
					Dex.prefs = key => key === preference;
					for (const front of [false, true]) for (const shiny of [false, true]) {
						const dir = (preference ? 'gen5' : 'gen5ani') + (front ? '' : '-back') + (shiny ? '-shiny' : '');
						const name = species === 'Greninja-Mega' && !shiny && !preference ? 'za-greninjamega' : species.toLowerCase();
						const asset = dir + '/' + name + (preference ? '.png' : '.gif');
						if (!preference) {
							const bytes = fs.readFileSync(path.join(__dirname, '../play.pokemonshowdown.com/sprites', asset));
							assert(new GifReader(bytes).numFrames() > 1, asset);
						}
						for (const teamPreview of [false, true]) for (const gender of ['M', 'F']) {
							const sprite = Dex.getSpriteData(species, front, {gen: 9, shiny, teamPreview, gender});
							assert.equal(sprite.url.split('/sprites/')[1].split('?')[0], asset);
						}
					}
				}
			} finally {
				Dex.prefs = prefs;
			}
		});
	}
});
