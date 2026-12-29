'use strict';
const assert = require('assert').strict;
const {MoveSearch} = require('./helpers/exclusive-move-picker.cjs')();
describe('Server-exported Gen 9 move picker', () => {
 for (const [species, ability, move, legal] of [
  ['golem','Brute Force','headsmash',true], ['golemalola','Rock Head','accelerock',true],
  ['golem','Shatterguard','naturepower',true], ['golemalola','Rock Head','naturepower',true],
  ['glimmora','Toxic Debris','naturepower',true], ['typenull','Unbound Crown','multiattack',true],
  ['phione','Rain Crown','heartswap',true],
  ['avalugghisui','Calving Armor','headsmash',true], ['glimmora','Corrosion','banefulbunker',true],
  ['farigiraf','Twin Focus','instruct',false], ['oranguru','Inner Focus','instruct',true],
  ['slowking','Regenerator','teleport',true], ['slowkinggalar','Regenerator','teleport',false],
  ['bronzong','Elevate','bodypress',true], ['bronzong','Elevate','recover',true],
  ['hypno','Insomnia','hex',true], ['phione','Hydration','takeheart',true],
  ['toxtricityaevian','Punk Rock','feverpitch',true], ['glalieaevian','No Ability','mudbarrage',true],
  ['umbreon','Ascendance','radiantassault',false], ['umbreon','Dark Aura','radiantassault',false],
  ['umbreon','Defiant','moonblast',false], ['umbreon','Defiant','shadowball',true],
  ['umbreon','Defiant','cosmicpower',false], ['umbreonperfect','Defiant','cosmicpower',false],
  ['raichu','Quick Feet','iciclecrash',false], ['raichualola','Static','petaldance',false],
  ['raichumegax','Surge Conduit','iciclecrash',false], ['raichumegay','Railgun Circuit','petaldance',false],
  ['jynx','Forewarn','psychoboost',false], ['jynxalt','Forewarn','psychoboost',false],
 ]) it(species + ' / ' + ability + ' / ' + move, () => {
  const search = new MoveSearch('move','gen9nofieldsinglesgame',{species,ability,moves:[]});
  assert.equal(search.canLearn(species,move),legal);
  assert.equal(search.getBaseResults().some(([type,id])=>type==='move' && id===move),legal);
 });
});
