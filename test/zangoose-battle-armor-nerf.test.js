const assert = require('assert').strict;
require('./battle.test');

describe('Mega Zangoose Toxic Armor display', () => {
	it('shows both components and keeps Rival Resolve separate', () => {
		assert.deepEqual([...Dex.getAbilityEffects('toxicarmor')].sort(), ['battlearmor', 'toxicarmor', 'toxicboost']);
		assert(!Dex.getAbilityEffects('venomarmor').has('battlearmor'));
		assert(Dex.getAbilityEffects('venomarmor').has('dualwield'));
		assert(Dex.abilities.get('toxicarmor').desc.includes('Poison doubles physical move power'));
		assert.deepEqual(Dex.species.get('zangoose').abilities, {0: 'Quick Feet', 1: 'Toxic Boost', H: 'Scrappy'});
		assert(Dex.abilities.get('toxicarmor').shortDesc.includes('Poisons Zangoose on Mega Evolution'));
		assert(!Dex.abilities.get('rivalresolve').desc.includes('poisoned if status-free'));
		assert.deepEqual(Dex.species.get('zangoosemega').passives, ['rivalresolve']);
	});
});
