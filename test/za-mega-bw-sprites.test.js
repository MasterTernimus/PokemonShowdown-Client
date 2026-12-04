'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const {Dex} = require('./helpers/isolated-dex.cjs')();
const root = path.resolve(__dirname, '../play.pokemonshowdown.com');
const credits = require('../play.pokemonshowdown.com/sprites/za-bw-credits.json');
const ids = [...new Set(credits.assets.map(a => a.id))];

describe('static Z-A Mega BW artwork', () => {
	for (const id of ids) it(`${id} uses static art`, () => {
		for (const front of [false, true]) for (const shiny of [false, true]) {
			const data = Dex.getSpriteData(id, front, {gen: 9, shiny});
			const asset = data.url.split('/sprites/')[1].split('?')[0];
			assert(!asset.includes('/za-'), asset);
			assert(fs.existsSync(path.join(root, 'sprites', asset)), asset);
		}
	});
});
