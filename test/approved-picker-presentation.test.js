'use strict';
const assert=require('assert').strict,fs=require('fs'),vm=require('vm');
require('./battle.test');
const BattleLog=new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-log.js','utf8')+'\nreturn BattleLog;')();
const host={};vm.runInNewContext(fs.readFileSync('play.pokemonshowdown.com/js/search.js','utf8'),{window:host,jQuery(){},Dex,toID,BattleLog});
const p=host.BattleSearch.prototype;
function context(gen=9){return {$el:{closest:()=>({length:1})},engine:{dex:Dex.forGen(gen),getTier:()=> 'OU',firstPokemonColumn:'Tier'},sortCol:null};}
describe('Compact native Pokemon picker presentation',()=>{
 it('retains native type icons, every ability/passive and all seven stats for custom forms',()=>{for(const name of ['Charizard-Mega-Y','Corviknight','Garchomp','Garchomp-Mega','Garchomp-Mega-Z','Garchomp-Battle-Bond','Greninja-Mega']){const species=Dex.species.get(name),html=p.renderPokemonRow.call(context(),species,0,0,'','');assert(html.includes('class="pokemon-picker-row"'),name);assert(html.includes('data-entry="pokemon|'+name+'"'));for(const type of species.types)assert(html.includes(Dex.getTypeIcon(type)),name+'/'+type);for(const a of Object.values(species.abilities))assert(html.includes(BattleLog.escapeHTML(a)),a);for(const id of species.passives||[])assert(html.includes(BattleLog.escapeHTML(Dex.abilities.get(id).name)));const values=[...html.matchAll(/class="col (?:statcol|bstcol)"><em>[^<]+<\/em><br \/>(\d+)/g)].map(m=>Number(m[1]));assert.deepEqual(values,[...['hp','atk','def','spa','spd','spe'].map(k=>species.baseStats[k]),species.bst]);}});
 it('uses the original two ability columns without card groups or disconnected parentheses',()=>{const html=p.renderPokemonRow.call(context(),Dex.species.get('Corviknight'),0,0,'','');assert(html.includes('twoabilitycol'));assert(html.includes('title="Special ability slot"'));assert(!html.includes('pokemon-abilities'));assert(!html.includes('pokemon-ability-choice'));assert(!html.includes('</span>('));});
 it('preserves non-picker rendering and generation-specific ability availability',()=>{const legacy=p.renderPokemonRow.call({engine:context().engine},Dex.species.get('Corviknight'),0,0,'','');assert(!legacy.includes('pokemon-picker-row'));const old=p.renderPokemonRow.call(context(4),Dex.species.get('Corviknight'),0,0,'','');assert(!old.includes(Dex.species.get('Corviknight').abilities.H));assert(!old.includes(Dex.species.get('Corviknight').abilities.S));const first=p.renderPokemonRow.call(context(1),Dex.species.get('Pikachu'),0,0,'','');assert(!first.includes('ability-name'));assert(first.includes('<em>Spc</em>'));assert(!first.includes('<em>SpD</em>'));});
 it('retains all native sorting buttons while searching',()=>{const html=p.renderPokemonSortRow.call(context());for(const key of ['name','type','ability','hp','atk','def','spa','spd','spe','bst'])assert(html.includes('data-sort="'+key+'"'),key);assert(html.includes('pokemon-picker-sort'));assert(!html.includes('pokemon-identity-sort'));});
 it('keeps sorting visible during filtered search without mutating engine results',()=>{const rows=[['pokemon','garchomp'],['pokemon','greninja']],r=context();Object.assign(r,{engine:{...r.engine,typedSearch:{searchType:'pokemon'},query:'g',results:rows,find:()=>true},cancelRendering(){},updateScroll(){},rosterFilter:list=>list.filter(row=>row[1]==='garchomp')});p.find.call(r,'g');assert.deepEqual(JSON.parse(JSON.stringify(r.resultSet)),[['sortpokemon',''],['pokemon','garchomp']]);assert.equal(rows.length,2);assert.equal(rows[0][0],'pokemon');});
 it('does not crash when search initializes without a typed search',()=>{const r=context();Object.assign(r,{engine:{...r.engine,typedSearch:null,query:'g',results:[['pokemon','garchomp']],find:()=>true},cancelRendering(){},updateScroll(){}});assert.doesNotThrow(()=>p.find.call(r,'g'));assert.deepEqual(JSON.parse(JSON.stringify(r.resultSet)),[['pokemon','garchomp']]);});
 it('hides description filter rows on an exact species lookup even when a roster excludes the species', () => {
  const rows = [['pokemon', 'samurott'], ['ability', 'shogunstance'], ['ability', 'shogunstance']];
  for (const allowed of [true, false]) {
   const r = context();
   Object.assign(r, {engine: {...r.engine, typedSearch: {searchType: 'pokemon'}, query: 'samurott', results: rows, find: () => true},
    cancelRendering() {}, updateScroll() {}, rosterFilter: list => list.filter(row => row[0] !== 'pokemon' || allowed)});
   p.find.call(r, 'samurott');
   assert.deepEqual(Array.from(r.resultSet, row => row[0]), allowed ? ['sortpokemon', 'pokemon'] : ['sortpokemon']);
  }
  assert.equal(rows.length, 3);
 });
});
