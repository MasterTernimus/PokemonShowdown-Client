const assert = require('assert').strict, fs = require('fs');
require('./battle.test');
const {BattleTooltips} = new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js', 'utf8') + '\nreturn {BattleTooltips};')();
describe('Field Speed grounding audit', () => {
 let battle, tips, own;
 beforeEach(() => {
  battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles', '|switch|p1a: Bronzong|Bronzong, L100|100/100', '|switch|p2a: Mew|Mew, L100|100/100']});
  tips = new BattleTooltips(battle);
  own = {speciesForme: 'Bronzong', ability: 'Levitate', baseAbility: 'Levitate', item: '', hp: 100, maxhp: 100, level: 100, status: '', stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
  battle.pseudoWeather = [['Icy Terrain', 0, 0]];
 });
 afterEach(() => battle.destroy());
 it('does not slow unrevealed Levitate or Air Balloon switch-ins', () => {
  assert.equal(tips.calculateModifiedStats(null, own).spe, 100);
  own.ability = own.baseAbility = 'No Ability'; own.item = 'Air Balloon';
  assert.equal(tips.calculateModifiedStats(null, own).spe, 100);
 });
 it('grounds under Gravity, Iron Ball and suppressed items', () => {
  own.item = 'Iron Ball'; assert.equal(tips.calculateModifiedStats(null, own).spe, 37);
  own.item = ''; battle.pseudoWeather.push(['Gravity', 0, 0]);
  assert.equal(tips.calculateModifiedStats(null, own).spe, 75);
  battle.pseudoWeather.pop(); own.ability = own.baseAbility = 'No Ability'; own.item = 'Air Balloon';
  battle.pseudoWeather.push(['Magic Room', 0, 0]);
  assert.equal(tips.calculateModifiedStats(null, own).spe, 75);
 });
 it('recognizes airborne composites consistently for active and unrevealed Pokemon', () => {
  own.ability = own.baseAbility = 'Pulse Triad';
  battle.p1.active[0].ability = 'Pulse Triad';
  assert.equal(tips.calculateModifiedStats(null, own).spe, 100);
  assert.equal(tips.calculateModifiedStats(battle.p1.active[0], own).spe, 100);
  battle.p1.active[0].volatiles.gastroacid = ['gastroacid'];
  assert.equal(tips.calculateModifiedStats(battle.p1.active[0], own).spe, 75);
 });
 it('keeps Mothborn airborne unless grounded and lists both components', () => {
  own.speciesForme = 'Venomoth';
  own.ability = own.baseAbility = 'Prism Wings';
  own.passives = Dex.species.get('venomoth').passives;
  for (const component of ['levitate', 'shielddust']) {
   assert(Dex.getPassiveAbilityEffects('mothborn').has(component));
  }
  assert.match(Dex.abilities.get('mothborn').desc, /Levitate/);
  assert.equal(battle.p1.active[0].isGrounded(own), false);
  assert.equal(tips.calculateModifiedStats(null, own).spe, 100);
  own.item = 'Iron Ball';
  assert.equal(battle.p1.active[0].isGrounded(own), true);
 });
 it('recognizes composite passives and their grounding overrides', () => {
  own.ability = own.baseAbility = 'No Ability'; own.passives = ['hydraflight'];
  const active = battle.p1.active[0];
  for (const field of ['Icy Terrain', 'New World Terrain', 'Water Surface Terrain', 'Murkwater Surface Terrain', 'Snowy Terrain']) {
   battle.pseudoWeather = [[field, 0, 0]];
   assert.equal(tips.calculateModifiedStats(active, own).spe, 100, field);
   assert.equal(tips.calculateModifiedStats(null, own).spe, 100, field);
   battle.pseudoWeather.push(['Gravity', 0, 0]);
   assert.equal(tips.calculateModifiedStats(active, own).spe, 75, field);
  }
 });
 it('preserves Gardevoir Void Veil Gravity immunity in active and bench stat previews',()=>{
  battle.add('|switch|p1a: Gardevoir|Gardevoir, L100|100/100');
  const active=battle.p1.active[0]; active.ability='Void Veil';
  own.speciesForme='Gardevoir'; own.ability=own.baseAbility='Void Veil';
  battle.pseudoWeather=[['New World Terrain',0,0],['Gravity',0,0]];
  assert.equal(active.isGrounded(own),false);
  assert.equal(tips.calculateModifiedStats(active,own).spe,100);
  assert.equal(tips.calculateModifiedStats(null,own).spe,100);
  active.volatiles.gastroacid=['gastroacid'];
  assert.equal(active.isGrounded(own),true);
  assert.equal(tips.calculateModifiedStats(active,own).spe,75);
 });
 it('does not exempt airborne Pokemon from the unconditional Underwater non-Water slowdown', () => {
  battle.pseudoWeather = [['Underwater Terrain', 0, 0]];
  assert.equal(tips.calculateModifiedStats(null, own).spe, 50);
 });
});
