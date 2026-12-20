'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const loadDex = require('./helpers/isolated-dex.cjs');

describe('Wraith Procession, Infernal Parade and Moon Veil client parity', () => {
	const context = loadDex(), {Dex} = context;
	it('shows the burn release and High Noon stat drop in the Dex and on the meters', () => {
		const tags = new Function('$', 'window', fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
			'\nreturn PokemonSprite.statusTable;')({easing: {}}, {});
		assert.match(tags.lanternready, /90 BP.*180.*100% burn/);
		assert.match(tags.highnoonready, /Pride Roar also lowers/);
		assert.match(tags.pridecharge, /ready High Noon/);
		assert.match(Dex.moves.get('lanternwake').desc, /90 power/);
		assert.equal(Dex.moves.get('prideroar').basePower, 95);
		assert.match(Dex.moves.get('prideroar').desc, /Releasing High Noon lowers/);
		assert.doesNotMatch(Dex.moves.get('prideroar').desc, /rall(y|ies)|raise|clear/i);
		const sun = Dex.getAbilityDisplayDetails(Dex.abilities.get('royalsun'), ['flamebody'], 'Pyroar-Mega');
		assert.match(sun.desc, /Pride Roar/);
	});
	it('shows the new hidden ability with existing choices and Blaze intact', () => {
		const species = Dex.species.get('Typhlosion-Hisui');
		assert.deepEqual({...species.abilities}, {0: 'Plasma Awakening', 1: 'Soul Fire', H: 'Wraith Procession', S: 'Ashen Seeds'});
		assert.deepEqual([...species.passives], ['blaze']);
		const ability = Dex.abilities.get('Wraith Procession');
		assert(ability.exists); assert(ability.desc.includes('Lantern Wake'));
		assert.equal(Dex.getMegaMovePreviews('Infernal Parade', {species: 'Typhlosion-Hisui', ability: 'Wraith Procession'})[0].move.id, 'lanternwake');
		assert.equal(Dex.getMegaMovePreviews('Infernal Parade', {species: 'Typhlosion-Hisui', ability: 'Soul Fire'}).length, 0);
		for (const [id, label] of [['enviousshadow', 'Envy'], ['voidcraft', 'Knell'], ['wraithprocession', 'Lantern']]) {
			assert.equal(Dex.getBankedPressureLabel({ability: id, bankedPressure: 2}), label + ' ready');
		}
		assert(!Dex.getAbilityEffects('wraithprocession').has('supremeoverlord'));
	});
	it('removes Friend Guard from Moon Veil without removing its other components', () => {
		const effects = Dex.getAbilityEffects('moonveil');
		assert(effects.has('pastelveil')); assert(effects.has('mistysurge')); assert(!effects.has('friendguard'));
		assert(!/Friend Guard|25% less damage/.test(Dex.abilities.get('moonveil').desc));
		assert(Dex.abilities.get('friendguard').exists);
	});
	it('updates Infernal Parade text and the actual preview callback', () => {
		const move = Dex.moves.get('infernalparade');
		assert(/Soul Fire does not independently double/.test(move.desc));
		vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../play.pokemonshowdown.com/js/battle-field-rules.js'), 'utf8'), context);
		const callback = context.BattleFieldMoveRules.infernalparade.basePowerCallback;
		const actor = (ability, passive) => ({
			hasAbility: input => [].concat(input).includes(ability),
			hasAbilityOrPassive: input => [].concat(input).some(id => id === ability || id === passive),
			status: '',
		});
		const field = {isTerrain: () => false};
		const user = actor('soulfire'), foe = actor('noability');
		assert.equal(callback.call({field}, user, foe, move), 65);
		assert.equal(callback.call({field}, user, actor('sleepwalker', 'comatose'), move), 130);
		foe.status = 'brn'; assert.equal(callback.call({field}, user, foe, move), 130); foe.status = '';
		assert.equal(callback.call({field}, actor('sinisterblaze'), foe, move), 130);
		assert.equal(callback.call({field: {isTerrain: () => true}}, user, foe, move), 130);
	});
});
