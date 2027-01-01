'use strict';
const assert = require('node:assert/strict');
const {Dex} = require('./helpers/isolated-dex.cjs')();
describe('Pressure and performer previews', () => {
	for (const [species, ability, move, name, category] of [
		['Vaporeon', 'Abyss Sniper', 'Water Pulse', 'Abyss Pulse', 'Special'],
		['Flareon', 'Furnace Heart', 'Flamethrower', 'Furnace Jet', 'Physical'],
		['Xatu', 'Predestined End', 'Future Sight', 'Written Fate', 'Special'],
		['Clawitzer', 'Maximum Output', 'Focus Blast', 'Granite Blast', 'Special'],
		...['Xatu', 'Sigilyph', 'Starmie', 'Noctowl', 'Drifblim'].map(species =>
			[species, 'Sky Fold', 'Psychic', 'Thin Ice Breaker', 'Special']),
		['Raichu', 'Thunder God', 'Thunder Punch', 'Lightning Rend', 'Physical'],
		['Toxtricity', 'Thunder God', 'Thunder Punch', 'Lightning Rend', 'Physical'],
	]) it(species + ' previews ' + name + ' with the correct category', () => {
		const preview = Dex.getMegaMovePreview(move, {species, ability});
		assert.equal(preview.move.name, name);
		assert.equal(preview.move.category, category);
		assert(!Dex.getMegaMovePreview(move, {species, ability: 'No Ability'}));
	});
	it('previews Granite Blast from the Octillery passive with all three ability choices', () => {
		for (const ability of ['Anchored Battery', 'Sniper', 'No Guard']) {
			const set = {species: 'Octillery', ability};
			const preview = Dex.getMegaMovePreview('Focus Blast', set);
			assert.equal(preview.move.name, 'Granite Blast');
			assert.equal(preview.move.basePower, 100);
			assert.equal(preview.move.category, 'Special');
			assert.equal(Dex.getStoneMoveOptions(set).filter(row => row.move.id === 'graniteblast').length, 1);
		}
	});
	it('lists Severing Gale once alongside Gardevoirite signatures with Last Colour', () => {
		const set = {species: 'Gardevoir', ability: 'Last Colour', item: 'Gardevoirite'};
		const rows = Array.from(Dex.getStoneMoveOptions(set), option => option.move.id);
		assert.deepEqual(rows, ['guardsong', 'veilslash', 'voidvolley', 'severinggale']);
	});
	it('keeps both Clawitzerite upgrades available', () => {
		const set = {species: 'Clawitzer', ability: 'Maximum Output', item: 'Clawitzerite'};
		const ids = Dex.getStoneMoveOptions(set).map(row => row.move.id);
		assert(ids.includes('graniteblast') && ids.includes('tidemortar'));
	});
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
		assert.equal(Dex.getBankedPressureLabel({ability:'Unleashed Ego', bankedPressure:1}), 'Riptide 1/2');
		assert.equal(Dex.getBankedPressureLabel({ability:'Unleashed Ego', bankedPressure:2}), 'Riptide ready');
		assert.equal(Dex.getBankedPressureLabel({ability:'Envious Shadow', bankedPressure:2}), 'Envy ready');
		assert.equal(Dex.getBankedPressureLabel({ability:'Adaptive Core', bankedPressure:1}), 'Reboot 1/3');
		assert.equal(Dex.getBankedPressureLabel({ability:'Adaptive Core', bankedPressure:2}), 'Reboot 2/3');
		assert.equal(Dex.getBankedPressureLabel({ability:'Adaptive Core', bankedPressure:3}), 'Reboot ready');
		assert.equal(Dex.getBankedPressureLabel({ability:'Wooly Conductor', bankedPressure:1}), 'Tempest 1/2');
	});
});
