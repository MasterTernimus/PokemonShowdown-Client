'use strict';
const assert = require('assert').strict;
const {Dex} = require('./helpers/isolated-dex.cjs')();

describe('Wetland signature previews', () => {
	for (const [id, ability, base, upgrade, type, bp] of [
		['stunfisk', 'Mudflat Dynamo', 'electroweb', 'bogsurge', 'Electric', 75],
		['stunfiskgalar', 'Iron Clamp', 'snaptrap', 'steelmaw', 'Steel', 85],
		['carnivine', 'Apex Flytrap', 'snaptrap', 'pitchertrap', 'Grass', 85],
	]) {
		it(id + ' only previews its own upgrade with the matching ability', () => {
			assert.equal(Dex.species.get(id).bst, 540);
			const route = Dex.getStanceMoveRoute(id, ability);
			assert.equal(route.base, base);
			assert.equal(route.move, upgrade);
			const move = Dex.moves.get(route.move);
			assert.equal(move.type, type);
			assert.equal(move.basePower, bp);
			assert.equal(move.pp, Dex.moves.get(base).pp);
			assert(!Dex.getStanceMoveRoute(id, 'No Ability'));
		});
	}
});
