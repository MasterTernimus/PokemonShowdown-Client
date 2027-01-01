'use strict';
const assert=require('assert').strict,fs=require('fs'),path=require('path');require('./battle.test');
const {BattleTooltips,ModifiableValue}=new Function(fs.readFileSync(path.join(__dirname,'../play.pokemonshowdown.com/js/battle-tooltips.js'),'utf8')+'\nreturn {BattleTooltips,ModifiableValue};')();
describe('Sacred Edge and Divine Favor tooltips', () => {
	let battle, p, q, own;
	beforeEach(() => {
		battle = new Battle({debug: true, log: [
			'|init|battle', '|gen|9', '|gametype|singles',
			'|switch|p1a: Gallade|Gallade-Mega, L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100',
		]});
		p = battle.p1.active[0];
		q = battle.p2.active[0];
		p.ability = 'Sacred Edge';
		own = {speciesForme: 'Gallade-Mega', ability: p.ability, baseAbility: p.ability,
			passives: ['sharpness'], item: '', hp: 100, maxhp: 100, level: 100, status: '',
			stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
	});
	afterEach(() => battle.destroy());
	function power() {
		const value = new ModifiableValue(battle, p, own);
		new BattleTooltips(battle).getMoveBasePower(Dex.moves.get('sacredsword'), 'Fighting', value, q);
		return [value.value, value.secondHitPower];
	}
	it('shows Hollow Hero once even when a direct hit and family priority overlap', () => {
		p.ability = own.ability = own.baseAbility = 'Hollow Hero';
		own.passives = [];
		assert.deepEqual(power(), [90, undefined]);
		p.volatiles.heroanswer = ['heroanswer'];
		assert.deepEqual(power(), [117, undefined]);
		p.volatiles.heropriority = ['heropriority'];
		assert.deepEqual(power(), [117, undefined]);
	});
	it('shows Siege Claw once for screens and raised defenses together', () => {
		p.speciesForme = own.speciesForme = 'Crawdaunt';
		p.ability = own.ability = own.baseAbility = 'Siege Claw';
		own.passives = ['shellarmor'];
		const move = Dex.moves.get('crunch');
		const preview = () => new BattleTooltips(battle).getMoveBasePower(
			move, 'Dark', new ModifiableValue(battle, p, own), q
		).value;
		assert.equal(preview(), move.basePower * 1.2);
		q.side.sideConditions.reflect = ['reflect'];
		assert.equal(preview(), move.basePower * 1.5);
		q.boosts.def = 2;
		assert.equal(preview(), move.basePower * 1.5);
		delete q.side.sideConditions.reflect;
		assert.equal(preview(), move.basePower * 1.5);
	});
	it('only shows Dual Wield on a ready Verdict, and never in FFA', () => {
		assert.deepEqual(power(), [135, undefined]);
		p.volatiles.verdictready = ['verdictready'];
		assert.deepEqual(power(), [135, 13.5]);
		battle.gameType = 'freeforall';
		assert.deepEqual(power(), [135, undefined]);
	});
	it('uses Favor instead when Cold Eclipse disables Sharpness', () => {
		battle.addPseudoWeather('Cold Eclipse Terrain', 0, 0);
		assert.deepEqual(power(), [108, undefined]);
		p.volatiles.verdictready = ['verdictready'];
		assert.deepEqual(power(), [135, 13.5]);
	});
	it('preserves passive Sharpness alone if Sacred Edge is suppressed', () => {
		p.volatiles.gastroacid = ['gastroacid'];
		assert.deepEqual(power(), [135, undefined]);
	});
	it('shows ordinary Favor and Verdict on a single-hit user', () => {
		p.ability = own.ability = own.baseAbility = 'Divine Favor';
		own.passives = [];
		assert.deepEqual(power(), [108, undefined]);
		p.volatiles.verdictready = ['verdictready'];
		assert.deepEqual(power(), [135, undefined]);
	});
});
