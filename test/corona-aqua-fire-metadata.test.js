/* global describe, it, Dex */
'use strict';
const assert = require('assert').strict;
require('./battle.test');
describe('Approved Fire Mane, Armored Shell and Corona Furnace metadata', () => {
	it('keeps Fire Mane Fire-only and Blazing Mane free of extra-hit components', () => {
		assert(Dex.abilities.get('firemane').desc.includes('effective Fire'));
		assert(Dex.getAbilityEffects('blazingmane').has('flashfire'));
		assert(!Dex.getAbilityEffects('blazingmane').has('proficient'));
		assert(Dex.abilities.get('blazingmane').desc.includes('1/4'));
	});
	it('gives regular Mega Golisopod Water resistances and Heatproof with Tough Claws separately', () => {
		const s = Dex.species.get('golisopodmega'); assert.equal(s.abilities[0], 'Armored Shell'); assert.deepEqual(s.passives, ['toughclaws']);
		const effects = Dex.getAbilityEffects('armoredshell'); assert(effects.has('heatproof'));
		for (const id of ['frisk', 'steadfast', 'waterveil', 'innerfocus']) assert(!effects.has(id), id);
		assert(Dex.abilities.get('armoredshell').desc.includes('Water attacks receive STAB'));
	});
	it('publishes Fire/Electric Plasma Eruption with unchanged Mega stats/passive', () => {
		const s = Dex.species.get('typhlosionmega'); assert.deepEqual(s.types, ['Fire', 'Electric']); assert.deepEqual(s.abilities, {0:'Plasma Eruption'}); assert.deepEqual(s.passives, ['galvanize']);
		assert.deepEqual(s.baseStats, {hp:78, atk:127, def:83, spa:137, spd:90, spe:120});
		const effects = Dex.getAbilityEffects('coronafurnace'); assert(effects.has('flamebody')); assert(!effects.has('moldbreaker')); assert(Dex.abilities.get('coronafurnace').desc.includes('Negative stages'));
	});
	it('uses shared Shed Skin recovery for Scrafty without changing its kit', () => {
		assert.equal(Dex.species.get('scrafty').abilities[0], 'Shed Skin');
		assert.deepEqual(Dex.species.get('scrafty').passives, ['gangleader']);
		assert.equal(Dex.species.get('scraftymega').abilities[0], 'Street Tyrant');
		assert.deepEqual(Dex.species.get('scraftymega').passives, ['gangleader']);
		for (const id of ['shedskin', 'streettyrant']) {
			assert(Dex.abilities.get('shedskin').desc.includes('1/4 max HP'));
			if (id === 'streettyrant') {assert(Dex.getAbilityEffects(id).has('shedskin'));assert.deepEqual(Dex.species.get('scraftymega').passives,['gangleader']);}
			assert(!/Scrafty.*1\/8/.test(Dex.abilities.get(id).desc + Dex.abilities.get(id).shortDesc));
		}
	});

});
