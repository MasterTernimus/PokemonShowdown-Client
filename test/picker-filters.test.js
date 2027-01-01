const assert=require('assert').strict,fs=require('fs'),path=require('path');
require('./battle.test');
global.BattleSearchIndex=require('../play.pokemonshowdown.com/data/search-index').BattleSearchIndex;
global.BattleSearchIndexOffset=require('../play.pokemonshowdown.com/data/search-index').BattleSearchIndexOffset;
global.BattleSearchIndexCount=require('../play.pokemonshowdown.com/data/search-index').BattleSearchIndexCount;
global.BattleTeambuilderTable=require('../play.pokemonshowdown.com/data/teambuilder-tables').BattleTeambuilderTable;
const {DexSearch}=new Function(fs.readFileSync(path.join(__dirname,'../play.pokemonshowdown.com/js/battle-dex-search.js'),'utf8')+'\nreturn {DexSearch};')();
function search(options={},query='',filters=null,sort=null){const s=new DexSearch();s.setType('pokemon','gen9nofieldsinglesgame');s.pickerOptions=options;s.filters=filters;s.sortCol=sort;s.find(query);return s;}
function ids(s){return s.results.filter(r=>r[0]==='pokemon').map(r=>r[1]);}
describe('Pokemon picker view filters',()=>{
 for(const family of ['Twin Stars','Shattered Stardom']) it('finds all four roles for '+family,()=>{
  const users=ids(search({},family));
  for(const id of 'altaria wigglytuff delcatty swanna persian liepard honchkrow mightyena meowsticf indeedeef bellossom oricorio primarina slowking meowstic indeedee inteleon zoroark'.split(' ')) assert(users.includes(id),id);
  for(const id of 'sylveon slowkinggalar zoroarkhisui'.split(' ')) assert(!users.includes(id),id);
 });
 it('finds all Hidden Inventory members through ordinary, hidden and composite slots',()=>{
  const inventory=ids(search({},'Hidden Inventory'));
  for(const id of ['dusknoir','dusknoirmega','palossand','spiritomb','chandelure','lucariomega','metagrossmega','wyrdeer','golduck','xatu','bronzong','claydol','alakazam','cursola','polteageist','slowkinggalar','froslass','trevenant'])assert(inventory.includes(id),id);
  assert(!inventory.includes('metagross'));
 });
 it('shows the two Borrowed Voices roles and species, keeping the event slot distinct',()=>{
  const users=ids(search({},'Borrowed Voices'));
  for(const id of ['mimikyu','silvally','zoroarkhisui','drapion','gliscor'])assert(users.includes(id),id);
  for(const id of ['ariados','banette','porygonz','scolipede'])assert(users.includes(id),id);
  assert(!users.includes('zoroark'));
  const s=new DexSearch();s.setType('ability','gen9nofieldsinglesgame','mimikyu');s.find('borrowed voices');
  assert.deepEqual(s.results.filter(row=>row[0]==='ability').map(row=>row[1]).sort(),['aeviantoxin','crimsonbastion','crimsonscorpion','cursedmarionette','patchworkheart','silkendecoy']);
 });
 it('finds expanded event rosters including members with a second family choice',()=>{
  for(const [family, roster] of [
   ['Hollow Paradise','pyukumuku spidops farfetchd orbeetle corsola shiinotic solrock gothorita'],
   ['Fallen Smile','kricketune lurantis raticate linoone pachirisu rapidashgalar lunatone swoobat delibird'],
   ['Colourless Court','farfetchd spidops delibird dewgong'],
  ]){
   const users=ids(search({},family));
   for(const id of ['chimecho','dewott','bayleef','kadabra'])assert(!users.includes(id));
   if(family==='Fallen Smile')assert(!users.includes('liepard'));
   for(const id of roster.split(' ')) assert.equal(users.filter(user=>user===id).length,1,id+' in '+family);
  }
 });
 it('finds family members through ordinary, event and Mega slots with the current filters',()=>{
  const court=ids(search({},'Colourless Court'));
  for (const id of ['thievul','froslassmega','ninjask','lopunnymega','sneasler','doublade','purugly']) assert(court.includes(id),id);
  assert.deepEqual(court, ids(search({},'Colorless Court')));
  assert(court.includes('sneasleraevian'));
  const fallen=ids(search({},'Fallen Smile'));
  const hollow=ids(search({},'HOLLOW paradise'));
  for(const id of ['weavile','persian','delphoxmega','houndoomvoidmega','absolmegaz','audinomega']){
   assert(fallen.includes(id),id+' missing from '+fallen.join(','));
   assert(!hollow.includes(id));
  }
  for(const id of ['espeon','wobbuffet','sableyemega','meowsticfmega','miloticaevian']){
   assert(hollow.includes(id),id+' missing from '+hollow.join(','));
   assert(!fallen.includes(id));
  }
  assert(!hollow.includes('sableye'));
  assert.deepEqual(ids(search({},'fallen-smile')),fallen);
  assert(!ids(search({hideMegas:true},'hollow paradise')).includes('sableyemega'));
  const filtered=ids(search({},'fallen smile',[['type','Fire']]));
  assert(filtered.includes('chandelure') && !filtered.includes('seviper'));
 });
 it('finds the two families in the ability picker as well',()=>{
  for(const [query,mon,ability] of [['Fallen Smile','weavile','witchbeasttamer'],['Hollow Paradise','espeon','emptylibrary'],['Hollow Paradise','escavalier','hollowhero']]){
   const s=new DexSearch();s.setType('ability','gen9nofieldsinglesgame',mon);s.find(query);
   assert(s.results.some(r=>r[0]==='ability'&&r[1]===ability));
  }
 });
	 it('hides the zero-stat placeholder from all picker queries',()=>{
	  assert(Dex.isSpeciesHidden('0')); assert(Dex.isSpeciesHidden('MissingNo'));
	  for (const query of ['', '0', 'missingno', '-custom']) assert(!ids(search({},query)).some(id=>id==='0'||id==='missingno'));
	 });
 let aliases;before(()=>{aliases=global.BattleAliases;global.BattleAliases={};});after(()=>{if(aliases===undefined)delete global.BattleAliases;else global.BattleAliases=aliases;});
 it('removes broken screenshot rows while keeping canonical regional species',()=>{
  const broken=['miloticalt','infernapereborn','roseradealt','infernapealt','empoleonalt','hisuibraviary','galarianslowbro','hisuityphlosion',''];
  const valid=['braviaryhisui','slowbrogalar','typhlosionhisui','milotic','infernape','roserade','empoleon'];
  const s=search();
  for(const options of [{},{hideMegas:true},{group:'regional'}]) {
   s.pickerOptions=options;
   const rows=s.filterPokemonPicker([...broken,...valid].map(id=>['pokemon',id]));
   assert(!rows.some(r=>broken.includes(r[1])));
   for(const id of valid.slice(0,3))assert(rows.some(r=>r[1]===id),id);
  }
  for(const q of ['', '-custom', ...broken.filter(Boolean)])assert(!ids(search({},q)).some(id=>broken.includes(id)),q);
  for(const id of valid)assert(ids(search({},id)).includes(id),id);
 });
 it('distinguishes true Megas, Core forms, temporary forms, and regional/cosmetic forms',()=>{
  const traits=id=>DexSearch.pokemonPickerTraits(Dex.species.get(id));
  assert(traits('charizardmegax').mega);assert(traits('cameruptpulse').pulse);assert(!traits('cameruptpulse').mega);assert(traits('cameruptpulse').gimmick);
  assert(traits('groudonprimal').gimmick);assert(traits('charizardgmax').gimmick);assert(traits('aegislashblade').gimmick);
  assert(traits('raichualola').regional);assert(!traits('raichualola').gimmick);assert(!traits('deerlingsummer').gimmick);
 });
 it('hides Mega and gimmick forms independently without mutating data',()=>{
  const records=Object.keys(BattlePokedex).filter(id => BattlePokedex[id].num);
  const snapshot=()=>JSON.stringify(records.map(id=>{const s=Dex.species.get(id);return [id,s.name,s.forme,s.baseStats,s.abilities,s.types];}));
  const before=snapshot();const megas=search({hideMegas:true},'-custom'),gimmicks=search({hideGimmicks:true},'-custom');
  assert(ids(megas).includes('cameruptpulse'));assert(!ids(gimmicks).includes('cameruptpulse'));assert(!ids(megas).some(id=>DexSearch.pokemonPickerTraits(Dex.species.get(id)).mega));
  assert.equal(snapshot(),before);
 });
 it('combines custom catalog, name, type, ability and stat sorting',()=>{
  const s=search({customOnly:true,hideMegas:true},'',[['type','Ghost']], 'bst');const found=ids(s);assert(found.length);
  assert.equal(new Set(found).size,found.length);for(const id of found)assert(Dex.species.get(id).types.includes('Ghost'));
  const pulse=ids(search({group:'pulse'},'mime'));assert.deepEqual(pulse,['mrmimepulse']);
  const ability=ids(search({group:'pulse'},'',[['ability','Pulse Filtration']]));assert.deepEqual(ability,['swalotpulse']);
 });
 for(const group of ['pulse','rift','regional'])it('browses '+group+' from current species metadata',()=>{
  const found=ids(search({group}));assert(found.length);assert(found.every(id=>DexSearch.pokemonPickerTraits(Dex.species.get(id))[group]));
 });
 it('supports an empty intersection and resetting without losing type filters',()=>{
  const s=search({group:'pulse',hideGimmicks:true},'',[['type','Water']]);assert.equal(ids(s).length,0);s.pickerOptions={group:'pulse'};s.results=null;s.find('');assert(ids(s).includes('swalotpulse'));assert.deepEqual(s.filters,[['type','Water']]);
 });
 it('does not apply Pokemon filters to moves',()=>{const s=new DexSearch();s.setType('move','gen9nofieldsinglesgame', 'mew');s.pickerOptions={group:'pulse',hideGimmicks:true};s.find('tackle');assert(s.results.some(r=>r[0]==='move'&&r[1]==='tackle'));});
});
describe('Approved ability client metadata',()=>{
 let aliases;before(()=>{aliases=global.BattleAliases;global.BattleAliases={shadowguard:'Void Craft'};});after(()=>{if(aliases===undefined)delete global.BattleAliases;else global.BattleAliases=aliases;});
 it('uses new names, components and descriptions',()=>{
  assert.equal(Dex.abilities.get('Shadow Guard').id,'voidcraft');assert.equal(Dex.species.get('mismagiusmega').abilities[0],'Void Craft');
  assert.match(Dex.abilities.get('shadowshield').desc,/half attack damage.*full HP/i);assert.match(Dex.abilities.get('spentforce').desc,/next two complete turns/);
  assert(Dex.getAbilityEffects('exalt').has('sharpness'));assert(!Dex.getAbilityEffects('exalt').has('innerfocus'));
  assert.match(Dex.abilities.get('pulsewaste').desc,/Swamp Field for 3 turns/);
  assert.match(Dex.abilities.get('pulsefiltration').desc,/3-turn Murkwater Surface/);
  assert.equal(Dex.items.get('anomalycore').megaStone['Mr. Mime-Galar'],'Mr. Mime-Pulse');
 });
});

describe('Totem selection visibility', () => {
 let aliases; before(() => { aliases = global.BattleAliases; global.BattleAliases = {}; });
 after(() => { if (aliases === undefined) delete global.BattleAliases; else global.BattleAliases = aliases; });
 it('hides metadata Totem forms from every search view while retaining species data', function () {
  // Exercise every real Totem in each supported catalog view.
  this.timeout(10000);
  const totems = Object.keys(BattlePokedex).filter(id => DexSearch.pokemonPickerTraits(Dex.species.get(id)).totem);
  const before = JSON.stringify(totems.map(id => Dex.species.get(id)));
  assert(totems.length >= 10);
  for (const options of [{}, {customOnly: true}, {group: 'regional'}, {hideMegas: true}]) {
   const picker = search(options);
   for (const query of ['', '-custom', 'totem', ...totems]) {
    picker.find(query);
    assert(!ids(picker).some(id => totems.includes(id)), query);
   }
  }
  assert(!ids(search({}, '', [['type', 'Electric']])).some(id => totems.includes(id)));
  assert(ids(search({group: 'regional'}, 'raticate')).includes('raticatealola'));
  assert.equal(JSON.stringify(totems.map(id => Dex.species.get(id))), before);
  for (const id of totems) assert(Dex.species.get(id).exists);
 });
 it('uses form metadata rather than an incidental name substring', () => {
  assert(!DexSearch.pokemonPickerTraits({id: 'totemtest', name: 'Totem Test', forme: ''}).totem);
  assert(DexSearch.pokemonPickerTraits({id: 'test', forme: 'Alola-Totem'}).totem);
  assert(DexSearch.pokemonPickerTraits({id: 'test', forme: 'Busted-Totem'}).totem);
 });
});

describe('Grouped family searches', () => {
 it('groups each species once by role and keeps the actual slot and Mega name', () => {
  for (const [query, roles] of [['Fallen Smile',6],['Hollow Paradise',7],['Colorless Court',6],
   ['Borrowed Voices',2],['Twin Stars',4],['Hidden Inventory',2]]) {
   const s = search({}, query);
   const users = ids(s);
   assert.equal(new Set(users).size, users.length);
   assert.equal(s.results.filter(row => row[0] === 'header').length, roles);
   let role, left = 0;
   for (const [kind,id] of s.results) {
    if (kind === 'header') {
     assert.equal(left,0);
     const parts = id.split(' · ');
     role = parts[0];
     left = Number(parts[1]);
     assert(left > 0);
    } else {
     assert.equal(kind,'pokemon');
     assert.equal(s.familyChoices.get(id)[0].role,role);
     left--;
    }
   }
   assert.equal(left,0);
  }
  const s = search({},'fallen smile');
  assert.deepEqual(s.familyChoices.get('absolmegaz'), [{role:'Bloodstained Smile',ability:'Omen Edge',slot:'Mega'}]);
  assert.equal(s.familyChoices.get('absol')[0].slot,'Event');
  assert.equal(s.familyChoices.get('chandelure')[0].slot,'Ability 2');
  const bug = search({},'Borrowed Voices').familyChoices.get('scolipedemega')[0];
  assert.equal(bug.ability,'Crimson Bastion (start with Crimson Scorpion)');
  s.find('absol');
  assert.equal(s.familyChoices.size,0);
  assert(s.results.some(row=>row[0]==='sortpokemon'));
 });
 it('recounts each group after applying a nickname roster', () => {
  const s = search({},'Fallen Smile');
  const one = s.results.filter(row => row[0] !== 'pokemon' || row[1] === 'absol');
  const rows = s.groupFamilyRows(one);
  assert.deepEqual(rows,[['header','Bloodstained Smile · 1'],['pokemon','absol']]);
  assert.deepEqual(s.groupFamilyRows([]),[]);
 });
 it('exposes only the requested Rejuv components', () => {
  for(const part of ['serenegrace','prankster','dryskin'])assert(Dex.getAbilityEffects('aevianmask').has(part),part);
  assert(!Dex.getAbilityEffects('aevianmask').has('technician'));
  assert(Dex.getAbilityEffects('aeviandirge').has('venomcanticle'));
  assert(!Dex.getAbilityEffects('aeviandirge').has('punkrock'));
  assert(Dex.getAbilityEffects('nighthunt').has('illuminate'));
 });
});
