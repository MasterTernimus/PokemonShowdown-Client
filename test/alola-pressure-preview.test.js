'use strict';
const assert = require('node:assert/strict');
const {Dex} = require('./helpers/isolated-dex.cjs')();
describe('Pressure and performer previews', () => {
	for (const [species, ability, base, name] of [
		['Primarina', 'Encore Aria', 'Sparkling Aria', 'Tide Aria'],
		['Incineroar', 'Ring Performer', 'Darkest Lariat', 'Ring Breaker'],
		['Decidueye', 'Canopy Performer', 'Spirit Shackle', 'Phantom Quill'],
		['Decidueye-Hisui', 'Canopy Performer', 'Spirit Shackle', 'Phantom Quill'],
	]) it(species + ' shows its upgrade only on the correct ability', () => {
		const rows = Dex.getMegaMovePreviews(base, {species, ability});
		assert.equal(rows.length, 1);
		assert.equal(rows[0].move.name, name);
		assert.equal(rows[0].move.basePower, 95);
		assert.equal(Dex.getMegaMovePreviews(base, {species, ability:'No Ability'}).length, 0);
	});
	it('shows the specific meter when benched', () => {
		assert.equal(Dex.getBankedPressureLabel({ability:'Adaptive Core', bankedPressure:2}), 'Reboot ready');
		assert.equal(Dex.getBankedPressureLabel({ability:'Wooly Conductor', bankedPressure:1}), 'Tempest 1/2');
	});
});
