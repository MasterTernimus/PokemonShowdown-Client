'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const {createHash} = require('crypto');
const path = require('path');
const {Dex} = require('./helpers/isolated-dex.cjs')();
const root = path.resolve(__dirname, '../play.pokemonshowdown.com');
const credits = require('../play.pokemonshowdown.com/sprites/za-bw-credits.json');
const ids = [...new Set(credits.assets.map(a => a.id))];

describe('credited Z-A Mega BW artwork', () => {
	for (const id of ids) it(`${id} uses its approved artwork`, () => {
		for (const front of [false, true]) for (const shiny of [false, true]) {
			const data = Dex.getSpriteData(id, front, {gen: 9, shiny});
			const asset = data.url.split('/sprites/')[1].split('?')[0];
			if (shiny) {
				assert(!asset.includes('/za-'), asset);
			} else {
				const credit = credits.assets.find(entry => entry.id === id && entry.side === (front ? 'front' : 'back'));
				assert.equal(asset, credit.installedPath);
				assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root, 'sprites', asset))).digest('hex'), credit.sha256);
			}
			assert(fs.existsSync(path.join(root, 'sprites', asset)), asset);
		}
	});
});
