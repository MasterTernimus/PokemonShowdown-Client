'use strict';
const assert = require('assert').strict;
const fs = require('fs');
require('./battle.test');
const {BattleTooltips, ModifiableValue} = new Function(
	fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js', 'utf8') +
	'\nreturn {BattleTooltips, ModifiableValue};'
)();

describe('Active aura and team power displays', () => {
	let battle, p, q, own, tips;
	beforeEach(() => {
		battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|doubles',
			'|switch|p1a: Mew|Mew, L100|100/100', '|switch|p1b: Ditto|Ditto, L100|100/100',
			'|switch|p2a: Mew|Mew, L100|100/100']});
		p = battle.p1.active[0]; q = battle.p2.active[0];
		own = {speciesForme: 'Mew', ability: 'No Ability', baseAbility: 'No Ability', passives: [],
			item: '', hp: 100, maxhp: 100, level: 100, status: '',
			stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
		tips = new BattleTooltips(battle);
	});
	it('applies Prism Skin after the Technician threshold and only against foes', () => {
		own.speciesForme = 'Kecleon';
		own.passives = ['prismskin'];
		own.ability = own.baseAbility = 'Shed and Seek';
		const move = Dex.moves.get('trailblaze');
		const power = target => tips.getMoveBasePower(move, 'Grass', new ModifiableValue(battle, p, own), target).value;
		assert.equal(power(q), 75);
		own.prismLastType = 'Fire';
		assert.equal(power(q), 93.75);
		assert.equal(power(battle.p1.active[1]), 75);
		own.prismLastType = 'Grass';
		assert.equal(power(q), 75);
	});
	it('recognizes the Strong Jaw boost in Plunder Fang', () => {
		own.speciesForme = 'Raticate';
		own.ability = own.baseAbility = 'Plunder Fang';
		assert.equal(tips.getMoveBasePower(Dex.moves.get('crunch'), 'Dark', new ModifiableValue(battle, p, own), q).value, 120);
	});
	it('shows Rocky Payload from Stone Circle and reserves passive Power Spot for the partner', () => {
		own.speciesForme = 'Stonjourner';
		own.ability = own.baseAbility = 'Stone Circle';
		own.passives = ['powerspot'];
		const move = Dex.moves.get('rockslide');
		const power = () => tips.getMoveBasePower(move, 'Rock', new ModifiableValue(battle, p, own), q).value;
		assert.equal(power(), move.basePower * 1.5);
		own.ability = own.baseAbility = 'Sturdy';
		assert.equal(power(), move.basePower);
	});
	it('shows the Cactus Chorus sound bonus once for Maractus', () => {
		own.speciesForme = 'Maractus';
		own.passives = ['cactuschorus'];
		own.ability = own.baseAbility = 'Solar Rush';
		const power = id => tips.getMoveBasePower(Dex.moves.get(id), 'Grass',
			new ModifiableValue(battle, p, own), q).value;
		assert.equal(power('hypervoice'), Dex.moves.get('hypervoice').basePower * 1.3);
		assert.equal(power('energyball'), Dex.moves.get('energyball').basePower);
	});
	it('applies passive Aura Break only against a foe with positive stages', () => {
		own.speciesForme = 'Zygarde';
		own.passives = ['aurabreak'];
		own.ability = own.baseAbility = 'Power Construct';
		const power = target => tips.getMoveBasePower(Dex.moves.get('earthquake'), 'Ground',
			new ModifiableValue(battle, p, own), target).value;
		const base = power(q);
		q.boosts.atk = -1;
		assert.equal(power(q), base);
		q.boosts.def = 1;
		assert.equal(power(q), base * 1.2);
		battle.p1.active[1].boosts.def = 1;
		assert.equal(power(battle.p1.active[1]), base);
	});
	it('shows only Technician power on Ambipom with Twin Tails', () => {
		own.speciesForme = 'Ambipom';
		own.passives = ['twintails'];
		own.ability = own.baseAbility = 'Technician';
		for (const id of ['tailslap', 'machpunch']) {
			const move = Dex.moves.get(id);
			const power = tips.getMoveBasePower(move, move.type, new ModifiableValue(battle, p, own), q);
			assert.equal(power.value, move.basePower * 1.5);
			assert.match(String(power), /Technician/);
		}
	});
	it('shows Lantern Wake at 70/90 power and doubles the correct value against status', () => {
		const power = () => tips.getMoveBasePower(
			Dex.moves.get('lanternwake'), 'Ghost', new ModifiableValue(battle, p, own), q
		).value;
		assert.equal(power(), 70);
		q.status = 'brn';
		assert.equal(power(), 140);
		p.volatiles.lanternready = ['lanternready'];
		assert.equal(power(), 180);
		q.status = '';
		assert.equal(power(), 90);
		assert.equal(Dex.moves.get('lanternwake').basePower, 70);
	});
	afterEach(() => battle.destroy());
	it('shows the Cloak Weave power bonus on every cloak and only on Bug attacks', () => {
		const power = id => {
			const move = Dex.moves.get(id);
			return tips.getMoveBasePower(move, move.type, new ModifiableValue(battle, p, own), q).value;
		};
		assert.equal(power('bugbuzz'), 90);
		for (const [form, move, bp] of [
			['Wormadam', 'pollenpuff', 108], ['Wormadam-Sandy', 'lunge', 96], ['Wormadam-Trash', 'skittersmack', 84],
		]) {
			own.speciesForme = p.speciesForme = form;
			own.passives = Dex.species.get(form).passives;
			assert.equal(power(move), bp);
			assert.equal(power('bugbuzz'), 108);
			assert.equal(power('earthpower'), 90);
		}
	});
	it('converts only Stomp with no extra power, even while the selected ability is suppressed', () => {
		own.passives = ['seasonalstride'];
		p.volatiles.gastroacid = ['gastroacid'];
		for (const [season, type] of Object.entries({Spring: 'Water', Summer: 'Fire', Autumn: 'Ground', Winter: 'Ice'})) {
			own.speciesForme = p.speciesForme = 'Sawsbuck-' + season;
			for (const id of ['stomp', 'megakick', 'hypervoice']) {
				const move = Dex.moves.get(id);
				const [actual] = tips.getMoveType(move, new ModifiableValue(battle, p, own));
				assert.equal(actual, id === 'stomp' ? type : 'Normal', season + ' ' + id);
				assert.equal(tips.getMoveBasePower(move, actual, new ModifiableValue(battle, p, own), q).value, move.basePower);
			}
		}
	});
	it('shows the kicking boost only on the selected seasonal Striker slot', () => {
		const kick = {...Dex.moves.get('doublekick'), basePower: 100, flags: {kick: 1}};
		for (const season of ['Spring', 'Summer', 'Autumn', 'Winter']) {
			own.speciesForme = p.speciesForme = 'Sawsbuck-' + season;
			own.passives = ['seasonalstride'];
			own.ability = own.baseAbility = p.ability = season + ' Striker';
			assert.equal(tips.getMoveBasePower(kick, 'Fighting', new ModifiableValue(battle, p, own), q).value, 140);
		}
	});
	for (const ability of ['Toxic Boost', 'Toxic Armor']) {
		it(ability + ' displays physical power for poison, field fallback and suppression', () => {
			own.ability = own.baseAbility = p.ability = ability;
			const powerOf = id => {
				const move = {...Dex.moves.get(id), basePower: 100};
				return tips.getMoveBasePower(move, move.type, new ModifiableValue(battle, p, own), q).value;
			};
			for (const field of ['', 'Corrosive Terrain', 'Murkwater Surface Terrain', 'Wasteland Terrain']) {
				battle.pseudoWeather = field ? [[field, 5, 5]] : [];
				for (const status of ['', 'psn', 'tox']) {
					own.status = p.status = status;
					assert.equal(powerOf('tackle'), status ? 200 : field ? 150 : 100);
					assert.equal(powerOf('swift'), 100);
				}
			}
			p.volatiles.gastroacid = ['gastroacid'];
			assert.equal(powerOf('tackle'), 100);
		});
	}
	function power(type = 'Dark', flags = {}, basePower = 80) {
		const move = {...Dex.moves.get('darkpulse'), basePower, category: 'Special', type, flags};
		return tips.getMoveBasePower(move, type, new ModifiableValue(battle, p, own), q);
	}
	for (const [field, factor] of [
		...["Dragon's Den", 'Fairy Tale', 'Rocky', 'Volcanic', 'Crystal Cavern', 'Cave',
			'Big Top', 'Mountain', 'Snowy Mountain', 'New World'].map(name => [name + ' Terrain', 1.3]),
		['Cold Eclipse Terrain', 1], ['Forest Terrain', 1], ['Desert Terrain', 1], ['', 1],
	]) {
		it(`shows Relentless Hunt's single ${factor}x bonus on ${field || 'no field'}`, () => {
			battle.pseudoWeather = field ? [[field, 5, 5]] : [];
			const limit = field === 'Cold Eclipse Terrain' ? 80 : 60;
			const baseline = power('Dark', {}, limit).value;
			const aboveLimit = power('Dark', {}, limit + 1).value;
			own.ability = 'Relentless Hunt';
			assert.equal(power('Dark', {}, limit).value, baseline * factor);
			assert.equal(power('Dark', {}, limit + 1).value, aboveLimit);
			p.volatiles.gastroacid = ['gastroacid'];
			assert.equal(power('Dark', {}, limit).value, baseline);
		});
	}
	for (const ability of ['Dark Aura', 'Dread Presence']) {
		it(`includes the user's ${ability} from the request before a public reveal`, () => {
			own.ability = own.baseAbility = ability;
			assert.equal(power().value, 80 * 5448 / 4096);
		});
		it(`includes an opponent's ${ability}, but not a suppressed or fainted holder`, () => {
			q.ability = ability;
			assert.equal(power().value, 80 * 5448 / 4096);
			q.volatiles.gastroacid = ['gastroacid']; assert.equal(power().value, 80);
			delete q.volatiles.gastroacid; q.fainted = true; assert.equal(power().value, 80);
		});
	}
	it('deduplicates multiple Dark Aura holders and reverses the boost with Aura Break', () => {
		own.ability = 'Dread Presence'; q.ability = 'Dark Aura';
		assert.equal(power().value, 80 * 5448 / 4096);
		battle.p1.active[1].ability = 'Aura Break'; assert.equal(power().value, 60);
	});
	it('keeps passive Aura when the selected ability is suppressed', () => {
		own.passives = ['darkaura']; p.volatiles.gastroacid = ['gastroacid'];
		assert.equal(power().value, 80 * 5448 / 4096);
	});
	it('includes Ange Fairy Aura without boosting unrelated types', () => {
		q.ability = 'Ange';
		assert.equal(power('Fairy').value, 80 * 5448 / 4096);
		assert.equal(power('Dark').value, 80);
	});
	it('does not infer an unrevealed opponent ability from its possible slots', () => {
		assert.equal(power().value, 80);
	});
	it('Battery boosts the holder and allies; suppression removes the selected boost', () => {
		own.ability = 'Battery'; assert.equal(power().value, 104);
		own.ability = 'No Ability'; battle.p1.active[1].ability = 'Battery';
		assert.equal(power().value, 104);
		battle.p1.active[1].volatiles.gastroacid = ['gastroacid']; assert.equal(power().value, 80);
	});
	it('Power Spot affects allies, not its own moves or opponents', () => {
		own.ability = 'Power Spot'; assert.equal(power().value, 80);
		q.ability = 'Power Spot'; assert.equal(power().value, 80);
		battle.p1.active[1].ability = 'Power Spot'; assert.equal(power().value, 104);
	});
	it('Steely Spirit boosts Steel moves only and respects suppression', () => {
		own.ability = 'Steely Spirit'; assert.equal(power('Steel').value, 120);
		assert.equal(power().value, 80);
		p.volatiles.gastroacid = ['gastroacid']; assert.equal(power('Steel').value, 80);
	});
	it('uses the stronger field versions of Battery, Power Spot and Steely Spirit', () => {
		own.ability = 'Battery'; battle.pseudoWeather = [['Electric Terrain', 5, 5]];
		assert.equal(power().value, 156);
		own.ability = 'No Ability'; battle.p1.active[1].ability = 'Battery';
		assert.equal(power().value, 104, 'Electric Terrain enhances Battery only for its holder');
		battle.p1.active[1].ability = 'No Ability'; battle.pseudoWeather = [['Holy Terrain', 5, 5]];
		// Compare on the same field: Holy Terrain separately halves Dark move power.
		const holyBaseline = power().value;
		battle.p1.active[1].ability = 'Power Spot';
		assert.equal(power().value, holyBaseline * 1.5);
		battle.p1.active[1].ability = 'No Ability'; own.ability = 'No Ability';
		battle.pseudoWeather = [['Fairy Tale Terrain', 5, 5]];
		const fairyTaleBaseline = power('Steel').value;
		own.ability = 'Steely Spirit';
		assert.equal(power('Steel').value, fairyTaleBaseline * 2);
	});
	it('uses just the strongest sound bonus or Battery once per attack', () => {
		battle.p1.active[1].ability = 'Resonance Force';
		assert.equal(power('Dark', {sound: 1}).value, 104);
		own.ability = 'Punk Rock';
		assert.equal(power('Dark', {sound: 1}).value, 104);
		own.ability = 'Tremor';
		assert.equal(power('Dark', {sound: 1}).value, 120);
		own.ability = 'Positive Circuit';
		battle.p1.active[1].ability = 'Negative Circuit';
		assert.equal(power().value, 104);
	});
	it('Resonance Force boosts sound moves only, once per holder', () => {
		own.ability = 'Resonance Force'; own.passives = ['resonanceforce'];
		assert.equal(power('Dark', {sound: 1}).value, 120);
		assert.equal(power().value, 80);
	});
	it('distinguishes the holder\'s Dual Wield boost from an allied boost', () => {
		own.passives = ['dualwield']; own.ability = 'Battery';
		let result = power('Dark', {pulse: 1});
		assert.equal(result.value, 104); assert.equal(result.secondHitPower, 12);
		own.ability = 'No Ability'; battle.p1.active[1].ability = 'Battery';
		result = power('Dark', {pulse: 1});
		assert(Math.abs(result.value - 62.4) < 1e-8); assert.equal(result.secondHitPower, result.value);
	});
	for (const gameType of ['multi', 'freeforall']) {
		it(`sees all aura holders and the correct allies in ${gameType}`, () => {
			battle.destroy();
			const log = ['|init|battle', '|gen|9', `|gametype|${gameType}`];
			for (let i = 1; i <= 4; i++) log.push(`|player|p${i}|Player ${i}|1`, `|teamsize|p${i}|1`);
			log.push('|start');
			for (let i = 1; i <= 4; i++) log.push(`|switch|p${i}${i > 2 ? 'b' : 'a'}: Mew ${i}|Mew|100/100`);
			battle = new Battle({debug: true, log});
			p = battle.p1.active[0]; q = battle.p2.active[0]; tips = new BattleTooltips(battle);
			battle.sides[3].active[1].ability = 'Dark Aura';
			assert.equal(power().value, 80 * 5448 / 4096);
			battle.sides[3].active[1].ability = 'No Ability';
			battle.sides[2].active[1].ability = 'Power Spot';
			assert.equal(power().value, gameType === 'multi' ? 104 : 80);
		});
	}
});
