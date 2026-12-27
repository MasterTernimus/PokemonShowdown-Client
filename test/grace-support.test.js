'use strict';
const assert = require('assert').strict;
const {Dex} = require('./helpers/isolated-dex.cjs')();

describe('Grace support descriptions', () => {
	it('shows plain Serene Grace without charging or the old cap', () => {
		const ability = Dex.abilities.get('serenegrace');
		assert.equal(ability.shortDesc, 'Doubles secondary-effect chances.');
		assert(ability.desc.includes('100%'));
		assert(!/charge|charging|60%/i.test(ability.desc));
	});
	it('shows Fortunate Wing ally support and its retained critical-hit reward', () => {
		const ability = Dex.abilities.get('fortunatewing');
		assert(ability.desc.includes('Active allies gain Serene Grace'));
		assert.match(ability.desc, /(?:5|five) turns of Safeguard/i);
		assert.match(ability.shortDesc, /allies gain Serene Grace/i);
	});
	it('shows Void Omen confusion immunity and its separate charge allowance', () => {
		const ability = Dex.abilities.get('voidomen');
		assert(ability.desc.includes('cannot become confused'));
		assert(!ability.desc.includes('Serene Grace'));
		assert(Dex.getAbilityEffects('voidomen').has('friendguard'));
		assert(!Dex.getAbilityEffects('voidomen').has('serenegrace'));
		assert(!ability.desc.includes('allies gain Serene Grace'));
		assert(!ability.shortDesc.includes('shares Serene Grace'));
		assert(ability.desc.includes('one charge turn per switch-in'));
		assert(!ability.desc.includes('60%'));
	});
	it('shows the current Encore Aria kit and both Primarina choices', () => {
		const effects = Dex.getAbilityEffects('encorearia');
		assert(effects.has('liquidvoice') && effects.has('soundproof'));
		assert(!effects.has('serenegrace'));
		const ability = Dex.abilities.get('encorearia');
		assert.match(ability.desc, /15%/);
		assert.doesNotMatch(ability.desc + ability.shortDesc, /Serene Grace|Safeguard|30%/);
		for (const id of ['primarina', 'primarinaalt']) {
			assert.deepEqual(Object.values(Dex.species.get(id).abilities), ['Encore Aria', 'Marvel Scale', "Idol's Legacy"]);
		}
	});
	it('removes inherited charging claims from composite descriptions', () => {
		for (const id of ['falsedevotion', 'truedevotion', 'encorearia']) {
			assert(!/removes charge|Skips move charge|up to 60%/i.test(Dex.abilities.get(id).desc), id);
		}
	});
});
