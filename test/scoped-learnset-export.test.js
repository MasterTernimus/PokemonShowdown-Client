'use strict';
const assert=require('assert').strict,fs=require('fs');require('./battle.test');
const {BattleMoveSearch,DexSearch}=new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-dex-search.js','utf8')+'\nreturn {BattleMoveSearch,DexSearch};')();
const raw=require('../play.pokemonshowdown.com/data/learnsets').BattleLearnsets;
const pairs=[['politoed','boomburst'],['primarina','boomburst'],['kommoo','shellsmash'],['luxray','extremespeed'],['luxraymega','extremespeed'],['scrafty','swordsdance'],['scraftymega','swordsdance'],['feraligatr','aquastep'],['gardevoirmega','darkvoid'],['froslassmega','bleakwindstorm'],['florgeswhite','magicpowder'],['typhlosionhisui','bitterblade'],['aegislashblade','tachyoncutter'],['gengargmax','spectralthief']];
describe('Scoped Gen9 movepool removal export and ancestor search',()=>{
 it('offers Moonblast to Aevian Mismagius for its Dusk Stone route', () => {
  const search = new BattleMoveSearch('move', 'gen9dragonsden', {species:'Mismagius-Aevian', ability:'Briar Hex', item:'Dusk Stone', moves:[]});
  assert(search.getBaseResults().some(row => row[0] === 'move' && row[1] === 'moonblast'));
 });
 it('shows both Unfezant builds with their Wing ability', () => {
  for (const [ability, picks] of [
   ['Unova Wing', ['razorwind', 'weatherball', 'triattack', 'aircutter']],
   ['Aevian Wing', ['headsmash', 'accelerock', 'closecombat', 'uturn']],
  ]) {
   const search = new BattleMoveSearch('move', 'gen9dragonsden', {species: 'Unfezant', ability, moves: []});
   const moves = new Set(search.getBaseResults().filter(row => row[0] === 'move').map(row => row[1]));
   for (const move of picks) assert(moves.has(move), ability + '/' + move);
  }
 });
 it('shows the new Empty Library support options only on Gothorita', () => {
  for (const [species, ability] of [['gothorita', 'Magic Guard'], ['gothitelle', 'Predestined End']]) {
   const search = new BattleMoveSearch('move', 'gen9dragonsden', {species, ability, moves: []});
   const rows = search.getBaseResults();
   for (const move of ['dazzlinggleam', 'lifedew', 'teleport']) {
    assert.equal(search.canLearn(species, move), species === 'gothorita', species + '/' + move);
    assert.equal(rows.some(r => r[0] === 'move' && r[1] === move), species === 'gothorita');
   }
  }
 });
 it('keeps new Court pass moves specific to the right forms and abilities', () => {
  for (const [species, ability, move, expected] of [
   ['espeon', 'Mind Freeze', 'icywind', true], ['espeon', 'Trace', 'icywind', false],
   ['furfroupharaoh', 'Fur Coat', 'shadowclaw', true], ['furfrou', 'Fur Coat', 'shadowclaw', false],
   ['sawsbucksummer', 'Summer Striker', 'temperflare', true], ['sawsbuckwinter', 'Winter Striker', 'temperflare', false],
  ]) {
   const search = new BattleMoveSearch('move', 'gen9dragonsden', {species, ability, moves: []});
   assert.equal(search.canLearn(species, move), expected, species + '/' + ability + ' legality');
   const rows = search.getBaseResults().filter(r => r[0] === 'move' && r[1] === move);
   assert.equal(rows.length, Number(expected), species + '/' + ability + ' suggestions');
  }
 });
 it('offers the restored Bronzong and Haxorus moves in the field teambuilder', () => {
  const bronzongMoves = [
   'afteryou', 'assurance', 'eerieimpulse', 'icebeam', 'magicalleaf', 'magiccoat', 'magicroom', 'mefirst',
   'mirrorbeam', 'mirrorcoat', 'mirrorshot', 'reflecttype', 'roleplay', 'selfdestruct', 'shockwave', 'snatch',
   'snowscape', 'synchronoise', 'terrainpulse', 'thunderwave', 'torment', 'triattack', 'waterpulse',
  ];
  for (const species of ['bronzong', 'bronzongmega', 'bronzongrejuv', 'haxorus', 'haxorusmega']) {
   const search = new BattleMoveSearch('move', 'gen9dragonsden', {species, moves: []});
   const moves = new Set(search.getBaseResults().filter(row => row[0] === 'move').map(row => row[1]));
   for (const move of species.startsWith('bronzong') ? bronzongMoves : ['sacredsword']) {
    assert(search.canLearn(species, move) && moves.has(move), species + '/' + move);
   }
  }
 });
 it('shows only the matching seasonal coverage move on each Sawsbuck', () => {
  const seasons = {sawsbuck: 'aquastep', sawsbucksummer: 'blazekick', sawsbuckautumn: 'earthquake', sawsbuckwinter: 'tripleaxel'};
  for (const [species, seasonalMove] of Object.entries(seasons)) {
   const search = new BattleMoveSearch('move', 'gen9dragonsden', {species, moves: []});
   const moves = new Set(search.getBaseResults().filter(row => row[0] === 'move').map(row => row[1]));
   for (const move of ['stompingtantrum', ...Object.values(seasons)]) {
    const legal = move === 'stompingtantrum' || move === seasonalMove;
    assert.equal(search.canLearn(species, move), legal, species + '/' + move);
    assert.equal(moves.has(move), legal, species + '/' + move);
   }
  }
 });
 for(const [id,move]of pairs)it(id+' excludes '+move+' through picker ancestry',()=>{
  assert(!raw[id]?.learnset[move]);
  const search=new BattleMoveSearch('move','gen9doublesrockyfield',{species:id,ability:Object.values(Dex.species.get(id).abilities)[0],moves:[]});
  assert.equal(search.canLearn(id,move),false);
  assert(!search.getBaseResults().some(row=>row[0]==='move'&&row[1]===move));
 });
 it('keeps all fourteen Banette cuts out of the live picker across Mega forms', () => {
  const cuts = ['bittermalice','crushclaw','eeriespell','flashcannon','iciclespear','ironhead','magicpowder',
   'meteormash','psychocut','sacredsword','smartstrike','playrough','slash','spectralthief'];
  for (const species of ['banette','banettemega','banettemegaz']) {
   const search = new BattleMoveSearch('move', 'gen9dragonsden', {species, item: 'Banettite', moves: []});
   const moves = new Set(search.getBaseResults().filter(row => row[0] === 'move').map(row => row[1]));
   for (const move of cuts) {
    assert(!moves.has(move), species + '/' + move);
    assert(!global.BattleTeambuilderTable.learnsets[species]?.[move], species + '/' + move);
    assert.equal(search.canLearn(species, move), false, species + '/' + move);
   }
   for (const retained of ['magnetbomb','mirrorshot','ancientpower']) assert(moves.has(retained), species + '/' + retained);
  }
 });
 it('labels an immediately typed Banette cut illegal without needing the unfiltered list first', () => {
  Object.assign(global, require('../play.pokemonshowdown.com/data/search-index'));
  global.BattleMovedex = require('../play.pokemonshowdown.com/data/moves').BattleMovedex;
  for (const species of ['Banette','Banette-Mega','Banette-Mega-Z']) {
   const search = new DexSearch();
   search.setType('move', 'gen9dragonsden', {species, item: 'Banettite', moves: []});
   search.find('Flash Cannon');
   assert.equal(search.illegalLabel('flashcannon'), 'Illegal', species);
   search.find('Magnet Bomb');
   assert.equal(search.illegalLabel('magnetbomb'), null, species);
  }
 });
 it('keeps Natural Gift out of the Sketch picker and Shaymin’s Seed Flare available', () => {
  for (const [species, move, allowed] of [['smeargle','naturalgift',false],['smeargle','seedflare',false],['shayminsky','seedflare',true]]) {
   const search = new BattleMoveSearch('move', 'gen9dragonsden', {species, moves: []});
   assert.equal(search.getBaseResults().some(row => row[0] === 'move' && row[1] === move), allowed, species + '/' + move);
  }
 });
 it('keeps the unlisted regional branch and cleric restrictions',()=>{
  assert(!Dex.getGen9MoveRemovals('breloomrejuv').includes('barbbarrage'));
  assert(!raw.roserade.learnset.revivalblessing);
  assert(!raw.meowstic.learnset.revivalblessing);
  assert(!raw.meowsticf.learnset.revivalblessing);
 });
 it('keeps Quiver Dance on Roselia while excluding it from both ordinary Roserade forms', () => {
  for (const [species, allowed] of [['roselia', true], ['roserade', false], ['roserademega', false]]) {
   const search = new BattleMoveSearch('move', 'gen9doublesrockyfield', {species, moves: []});
   assert.equal(search.canLearn(species, 'quiverdance'), allowed, species);
   assert.equal(search.getBaseResults().some(row => row[0] === 'move' && row[1] === 'quiverdance'), allowed, species);
  }
 });
 it('keeps Pikachu’s Freeze-Dry without showing it on Raichu or its forms', () => {
  for (const species of ['pikachu', 'raichu', 'raichualola', 'raichumegax', 'raichumegay']) {
   const search = new BattleMoveSearch('move', 'gen9dragonsden', {species, moves: []});
   const allowed = species === 'pikachu';
   assert.equal(search.canLearn(species, 'freezedry'), allowed, species);
   assert.equal(search.getBaseResults().some(row => row[0] === 'move' && row[1] === 'freezedry'), allowed, species);
  }
 });
});

describe('Rift Opening client learnset export',()=>{
 it('exposes all twenty selected learners in the current-generation move picker',()=>{
  const learners=['alakazam','gengar','mismagius','claydol','dusknoir','deoxys','bronzong','spiritomb','dialga','palkia','giratina','cresselia','darkrai','gothitelle','beheeyem','hoopa','solgaleo','lunala','necrozma','hatterene'];
  assert.deepEqual(Object.keys(raw).filter(id=>raw[id].learnset?.riftopening).sort(),learners.slice().sort());
  for(const id of learners){
   const search=new BattleMoveSearch('move','gen9doublesrockyfield',{species:id,ability:Object.values(Dex.species.get(id).abilities)[0],moves:[]});
   assert.equal(search.canLearn(id,'riftopening'),true,id);
   assert(search.getBaseResults().some(row=>row[0]==='move'&&row[1]==='riftopening'),id+' picker');
  }
 });
});
