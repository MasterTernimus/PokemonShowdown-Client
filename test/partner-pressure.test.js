'use strict';
const assert = require('node:assert/strict');
const fs = require('fs');
require('./battle.test');
const sprite = new Function('$', 'window', fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
	'\nreturn PokemonSprite;')({easing: {}}, {});
const dex = require('./helpers/isolated-dex.cjs')().Dex;

describe('Partner Pressure previews and badges', () => {
	it('shows both contract meters, their payoffs and the two Mega components', () => {
		for (const [id, title] of [
			['iceaegis', 'Ice Aegis'], ['glaciationone', 'Glaciation 1/3'], ['glaciationtwo', 'Glaciation 2/3'],
			['beastoftheend', 'Beast of the End'], ['harmonytwo', 'Harmony 2/6'], ['harmonyfour', 'Harmony 4/6'],
			['rainbowsword', 'Rainbow Sword'],
		]) {
			const tag = sprite.getEffectTag(id);
			assert(tag.includes(title));
			assert.match(tag, /data-help="[^"]+"/);
		}
		for (const ability of ['spiritknight', 'argentdevotion']) {
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 2}), 'Harmony 4/6');
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 3}), 'Rainbow Sword ready');
			assert(dex.getAbilityEffects(ability).has('innerfocus'));
			assert(dex.abilities.get(ability).desc.includes('Rainbow Sword'));
		}
		for (const ability of ['auroradomain', 'frozenpromise']) {
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 2}), 'Glaciation 2/3');
			assert(dex.abilities.get(ability).desc.includes('Puck'));
		}
		assert(dex.getAbilityEffects('argentdevotion').has('spiritknight'));
		assert(dex.getAbilityEffects('auroradomain').has('frozenpromise'));
		for (const id of ['ceruledge', 'leavanny', 'doublade']) assert.equal(dex.species.get(id).abilities.S, 'Spirit Knight');
		for (const id of ['ninetalesalola', 'aurorus', 'frosmoth']) assert.equal(dex.species.get(id).abilities.S, 'Frozen Promise');
		assert.equal(dex.species.get('froslass').abilities.H, 'Frozen Promise');
	});
	it('explains Counter Battery and shows the two granted effects together', () => {
		assert.match(dex.abilities.get('heavyartillery').desc, /Counter Battery: Once per entry/);
		assert.match(sprite.getEffectTag('artilleryreload'), /Counter Battery/);
		assert.match(sprite.getEffectTag('fulloutput'), /Full Output/);
	});
	for (const [ability, weather] of [['Imperial Ascendant', 'Snowscape'], ['Imperial Eternal', 'RainDance']]) {
		it(ability + ' shows an exact three-turn weather timer', () => {
			const battle = new Battle({debug: true, log: ['|gen|9', '|switch|p1a: Empoleon|Empoleon|100/100',
				'|switch|p2a: Mew|Mew|100/100',
				'|-weather|' + weather + '|[from] ability: ' + ability + '|[of] p1a: Empoleon|[turns] 3']});
			try {
				battle.seekTurn(Infinity);
				assert.equal(battle.weatherTimeLeft, 3);
				assert.equal(battle.weatherMinTimeLeft, 3);
			} finally {
				battle.destroy();
			}
		});
	}
	for (const [species, ability, base, id, power] of [
		['Drapion', 'Crushing Venom', 'Crunch', 'visecrunch', 90],
		['Machamp', 'Perfect Form', 'Chi Strike', 'fourfoldchi', 85],
		['Electivire', 'Dynamo Heart', 'Thunder Punch', 'voltagefist', 80],
		['Electivire', 'Thunder God', 'Thunder Punch', 'lightningrend', 85],
		['Magmortar', 'Furnace Heart', 'Flamethrower', 'furnacejet', 80],
		['Nidoking', 'Royal Onslaught', 'Poison Jab', 'crownjab', 95],
		['Nidoqueen', 'Royal Aegis', 'Earth Power', 'crownquake', 100],
		['Crobat', 'Winged Wraith', 'Leech Life', 'crimsondrain', 90],
		['Goodra', 'Gentle Embrace', 'Dragon Pulse', 'shelterpulse', 100],
		['Goodra-Hisui', 'Shellbound Fury', 'Flash Cannon', 'shellcannon', 100],
		['Kingdra', 'Abyss Sniper', 'Snipe Shot', 'abyssshot', 95],
		['Excadrill-Mega', 'Deep Bore', 'Drill Run', 'clawdrill', 95],
		['Salazzle-Mega', 'Corrosive Burn', 'Venoshock', 'venomflash', 80],
	]) {
		it(species + ' shows ' + id + ' with ' + ability, () => {
			const preview = dex.getMegaMovePreviews(base, {species, ability})[0];
			assert.equal(preview.move.id, id);
			assert.equal(preview.move.basePower, power);
			assert.equal(dex.signatureFieldBases[id], dex.moves.get(base).id);
			if (!species.includes('Mega')) assert(!dex.getStanceMoveRoute(species, 'No Ability'));
		});
	}
	for (const [ability, title] of [
		['Atrocity', 'Cinderheart'],
		['Sun Sovereign', 'Suncrest'],
		['Bombardment', 'Breach'],
		['Virulence', 'Wild Bloom'],
		['Imperial Ascendant', 'Ice Crown'],
		['Imperial Eternal', 'Tide Crown'],
		['deepbore', 'Bedrock'],
		['corrosiveburn', 'Fever'],
		['crushingvenom', 'Pincer'],
		['perfectform', 'Kiai'],
		['titansknuckles', 'Titan Chi'],
		['dynamoheart', 'Dynamo'],
		['furnaceheart', 'Furnace'],
		['patriarchswrath', 'Siege'],
		['matriarchsvigil', 'Regency'],
		['wingedwraith', 'Bloodwing'],
		['Slow Clamp', 'Slow Boil'],
		['gentleembrace', 'Dewdrop'],
		['shellboundfury', 'Shellguard'],
		['abysssniper', 'Deadeye'],
	]) {
		it(title + ' has a payoff at each stage and a named bench indicator', () => {
			const key = title.toLowerCase().replace(/ /g, '');
			const half = sprite.getEffectTag(key + 'charge');
			assert(half.includes(title + ' 1/2'));
			assert.match(half, /data-next="[^"]+"/);
			const help = half.match(/data-help="([^"]+)"/)[1];
			assert(sprite.getEffectTag(key + 'ready').includes(help));
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 2}), title + ' ready');
			assert(dex.abilities.get(ability).desc.includes(title + ' Pressure'));
		});
	}
	it('shows all three crit stages separately from Titan Chi and clears them on switching', () => {
		const battle = new Battle({debug: true, log: ['|gen|9', '|switch|p1a: Mew|Mew|100/100',
			'|switch|p2a: Mew|Mew|100/100']});
		try {
			battle.seekTurn(Infinity);
			const mon = battle.getPokemon('p1a: Mew');
			for (const level of [1, 2, 3, 3]) {
				battle.runMinor(['-start', 'p1a: Mew', 'move: G-Max Chi Strike'], {});
				assert.equal(mon.volatiles.gmaxchistrike[1], level);
				assert(sprite.chiStrikeBadge(level).includes('Crit +' + level));
			}
			mon.clearVolatile();
			assert(!mon.volatiles.gmaxchistrike);
		} finally {
			battle.destroy();
		}
	});
});
