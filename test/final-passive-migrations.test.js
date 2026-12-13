'use strict';
const assert=require('assert').strict,fs=require('fs');require('./battle.test');
const {BattleTooltips}=new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js','utf8')+'\nreturn {BattleTooltips};')();
describe('Final passive migration display',()=>{
 it('shows Medicham’s Apophyll branch and Mantra',()=>{
  assert.deepEqual(Dex.species.get('medicham').abilities,{0:'Limber',1:'Telepathy',H:'Apophyll Mind'});
  const effects=Dex.getAbilityEffects('enlightenment');
  for (const id of ['limber','apophyllmind','innerfocus']) assert(effects.has(id),id);
  assert.match(Dex.abilities.get('enlightenment').desc,/Mantra/);
  const set={species:'Medicham',item:'Medichamite',ability:'Telepathy'};
  assert(Dex.getMegaMovePreviews('chistrike',set).some(m=>m.label.includes('Ashen Palm')));
  assert.equal(Dex.getMegaMovePreviews('forcepalm',set).length,0);
  assert.equal(Dex.getBankedPressureLabel({ability:'Enlightenment',bankedPressure:2}),'Mantra ready');
 });
 it('previews Absol and both Mega forms correctly',()=>{
  for (const [item,category] of [['','Physical'],['Absolite','Special'],['Absolite Z','Physical']]) {
   assert.equal(Dex.getTeambuilderMoveCategory(Dex.moves.get('razorwind'),{species:'Absol',item}),category);
  }
  assert.equal(Dex.species.get('absol').abilities[1],'Disaster Call');
  assert(Dex.getAbilityEffects('doomwarning').has('disastercall'));
  assert(!Dex.getAbilityEffects('doomwarning').has('magicguard'));
 });
 for(const [id,passive]of Object.entries({ursaluna:'unnerve',ursalunabloodmoon:'mindseye',archaludon:'stalwart',tsareena:'queenlymajesty',tsareenaalt:'queenlymajesty',porygon2:'download',porygonz:'download',medicham:'purepower'}))it(id+' passive metadata',()=>assert.deepEqual(Dex.species.get(id).passives,[passive]));
 for(const ability of ['Still Mind','Pure Power'])it('native Pure Power once under '+ability,()=>{const b=new Battle({debug:true,log:['|init|battle','|gen|9','|gametype|singles','|switch|p1a: Medicham|Medicham, L100|100/100','|switch|p2a: Mew|Mew, L100|100/100']});try{const p=b.p1.active[0];p.ability=ability;const own={speciesForme:'Medicham',ability,passives:['purepower'],item:'',hp:100,maxhp:100,level:100,status:'',stats:{atk:100,def:100,spa:100,spd:100,spe:100}},t=new BattleTooltips(b);assert.equal(t.calculateModifiedStats(p,own).atk,200);p.volatiles.gastroacid=['gastroacid'];assert.equal(t.calculateModifiedStats(p,own).atk,200);b.pseudoWeather.push(['Psychic Terrain',5,5]);assert.equal(t.calculateModifiedStats(p,own).atk,100);assert.equal(t.calculateModifiedStats(p,own).spa,200);assert.equal(t.calculateModifiedStats(p,own,true).spa,100);assert.equal(own.stats.atk,100);assert.equal(own.stats.spa,100);}finally{b.destroy();}});
 it('Empress native Includes excludes QM, keeps Royal Decree and Long Reach',()=>{for(const id of ['tsareena','tsareenaalt']){const parts=Dex.getAbilityDisplayComponents('empress',Dex,['queenlymajesty'],id);assert(!parts.includes('queenlymajesty'));assert(parts.includes('royaldecree'));assert(parts.includes('longreach'));}assert.deepEqual(Dex.getAbilityDisplayComponents('empress',Dex,[],'mew'),['royaldecree','longreach']);});
 for(const [id,parts]of [['bloodmoongaze',['infiltrator','competitive']],['errorhandler',['aromaveil','infiltrator']],['stillmind',['anticipation','oblivious']]])it(id+' full Includes',()=>assert.deepEqual(Dex.getAbilityDisplayComponents(id,Dex),parts));
});
