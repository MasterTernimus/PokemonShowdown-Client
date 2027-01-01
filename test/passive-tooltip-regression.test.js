const assert = require('assert').strict;
const fs = require('fs');
require('./battle.test');
global.BattleMovedex = require('../play.pokemonshowdown.com/data/moves.js').BattleMovedex;
const {BattleTooltips, ModifiableValue} = new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js', 'utf8') + '\nreturn {BattleTooltips, ModifiableValue};')();
describe('Passive tooltip calculations', () => {
 it('uses the approved regional passive rather than inheriting the ordinary form', () => {
  const expected = {arcanineaevian:'overcoat',gyaradosaevian:'ashenwake',gyaradosaevianmega:'afterglow',ampharosaevian:'polarfleece',ampharosaevianmega:'polarfleece',glalieaevian:'levitate',glalieaevianmega:'levitate',roseradeaevian:'beguilingbouquet',froslassaevian:'levitate',froslassaevianmega:'hydration',chandelureaevian:'illuminate',kommooaevian:'poisontouch'};
  for (const [id, passive] of Object.entries(expected)) assert.deepEqual(Dex.species.get(id).passives, [passive], id);
 });
 let battle, p, own, tips;
 beforeEach(() => {
  battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|gametype|singles', '|switch|p1a: Galvantula|Galvantula, L100|100/100', '|switch|p2a: Chansey|Chansey, L100|100/100']});
  p = battle.p1.active[0]; p.ability = 'Neutralization';
  own = {speciesForme: 'Galvantula', ability: 'Neutralization', baseAbility: 'Neutralization', item: '', hp: 100, maxhp: 100, level: 100, status: '', stats: {atk: 100, def: 100, spa: 100, spd: 100, spe: 100}};
  tips = new BattleTooltips(battle);
 });
 afterEach(() => battle.destroy());
 it('applies innate Compound Eyes once, including under suppression', () => {
  const accuracy = () => tips.getMoveAccuracy(Dex.moves.get('thunder'), new ModifiableValue(battle, p, own), battle.p2.active[0]).value;
  assert.equal(accuracy(), 91);
  p.volatiles.gastroacid = ['gastroacid']; assert.equal(accuracy(), 91);
  delete p.volatiles.gastroacid; p.ability = own.ability = own.baseAbility = 'Compound Eyes'; assert.equal(accuracy(), 91);
  own.passives = []; p.volatiles.gastroacid = ['gastroacid']; assert.equal(accuracy(), 70);
 });
 it('shows Leek Guard on Kanto Farfetchd with or without its Leek', () => {
  own.speciesForme = p.speciesForme = 'Farfetchd';
  own.ability = own.baseAbility = p.ability = 'Clean Sweep';
  for (const item of ['', 'leek', 'eviolite']) {
   own.item = item;
   const stats = tips.calculateModifiedStats(p, own);
   assert.deepEqual([stats.def, stats.spd], [150, 150]);
  }
 });
 for (const [species, ability, passive, weather, field] of [
  ['Sandslash', 'Broken Sanctuary', 'sandrush', 'sandstorm', 'Desert Terrain'],
  ['Sandslash-Alola', 'Frozen Devotion', 'slushrush', 'hail', 'Icy Terrain'],
 ]) it(species + ' shows the passive Speed boost exactly once in weather and on its field', () => {
  own.speciesForme = p.speciesForme = species;
  own.passives = [passive];
  own.ability = own.baseAbility = p.ability = ability;
  assert.equal(tips.calculateModifiedStats(p, own).spe, 100);
  battle.weather = weather;
  assert.equal(tips.calculateModifiedStats(p, own).spe, 200);
  battle.pseudoWeather = [[field, 0, 0]];
  assert.equal(tips.calculateModifiedStats(p, own).spe, 200);
  battle.weather = '';
  assert.equal(tips.calculateModifiedStats(p, own).spe, 200);
 });
 for (const ability of ['Sand Rush']) it(ability + ' doubles Speed only once and respects suppression', () => {
  p.ability = own.ability = own.baseAbility = ability; own.passives = [];
  assert.equal(tips.calculateModifiedStats(p, own).spe, 100);
  battle.weather = 'sandstorm'; assert.equal(tips.calculateModifiedStats(p, own).spe, 200);
  battle.pseudoWeather = [['Desert Terrain', 0, 0]]; assert.equal(tips.calculateModifiedStats(p, own).spe, 200);
  battle.weather = ''; assert.equal(tips.calculateModifiedStats(p, own).spe, 200);
  battle.pseudoWeather = [['Ashen Beach Terrain', 0, 0]]; assert.equal(tips.calculateModifiedStats(p, own).spe, 200);
  p.volatiles.gastroacid = ['gastroacid']; assert.equal(tips.calculateModifiedStats(p, own).spe, 100);
 });
});
