const assert=require('assert').strict,fs=require('fs'),path=require('path');require('./battle.test');
global.BattleMovedex=require('../play.pokemonshowdown.com/data/moves.js').BattleMovedex;
require('../play.pokemonshowdown.com/js/battle-field-rules');require('../play.pokemonshowdown.com/js/battle-field-tooltips');
const{BattleTooltips,ModifiableValue}=new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js','utf8')+'\nreturn {BattleTooltips,ModifiableValue};')();
const serverRoot=process.env.PS_SERVER_SOURCE;
const fields=['','rockyterrain','mountainterrain','snowymountainterrain','caveterrain','volcanicterrain','coldeclipseterrain'];
function setup(ability='Power Drill',passives=[],species='Mew'){
 const battle=new Battle({debug:true,log:['|init|battle','|gen|9','|gametype|singles','|switch|p1a: Test|'+species+', L100|100/100','|switch|p2a: Mew|Mew, L100|100/100']});
 const p=battle.p1.active[0];p.ability=ability;const own={speciesForme:species,ability,baseAbility:ability,passives,item:'',hp:100,maxhp:100,level:100,status:'',stats:{atk:100,def:100,spa:100,spd:100,spe:100}},tips=new BattleTooltips(battle);
 return {battle,p,own,tips,power(id,hit=1){const m=typeof id==='string'?Dex.moves.get(id):id;return tips.getMoveBasePower(m,m.type,new ModifiableValue(battle,p,own),battle.p2.active[0],hit);},field(id){battle.pseudoWeather=id?[[(global.BattleFieldRules.find(f=>f.id===id)||{name:id}).name,0,0]]:[];}};
}
describe('Power Drill move previews',()=>{
 it('includes the inherited Tyrant Stream bite bonus in Crown Rend', () => {
  const h = setup('Tyrant Domain', [], 'Tyrantrum-Mega');
  try {
   assert.equal(h.power('crownrend').value, 120);
   h.battle.p2.active[0].boosts.def = 1;
   assert.equal(h.power('crownrend').value, 150);
  } finally {
   h.battle.destroy();
  }
 });
 it('shows both the Twineedle and drill bonuses per hit of Triple Sting', () => {
  const h = setup('Spiral Evolution', [], 'Beedrill-Mega');
  try {
   assert.equal(Number(h.power('triplesting').value), 150);
   h.field('rockyterrain');
   assert.equal(Number(h.power('triplesting').value), 200);
  } finally {
   h.battle.destroy();
  }
 });
 for(const ability of ['Power Drill','Deep Bore','Swift Drill','Royal Armament',"Patriarch's Wrath",'Relentless Link'])for(const field of fields)it(ability+' / '+(field||'no field')+' applies drill boost exactly once',()=>{const h=setup(ability);try{h.field(field);const off=setup('No Ability');off.field(field);try{for(const id of ['drillrun','horndrill','stoneedge']){const expected=off.power(id).value*(id==='stoneedge'?1:field&&field!=='coldeclipseterrain'?2:1.5);assert.equal(h.power(id).value,expected,id);}}finally{off.battle.destroy();}}finally{h.battle.destroy();}});
 it('shows expected Rocky power without double counting the Rock field bonus',()=>{const h=setup();try{assert.equal(h.power('drillrun').value,120);assert.equal(h.power('horndrill').value,195);h.field('rockyterrain');assert.equal(h.power('drillrun').value,160);assert.equal(h.power('horndrill').value,390);assert.equal(h.power('stoneedge').value,150);}finally{h.battle.destroy();}});
 it('deduplicates native plus copied Power Drill and preserves passive suppression immunity',()=>{const h=setup('Power Drill',['powerdrill'],'Rhydon');try{assert.equal(h.power('drillrun').value,120);h.p.volatiles.gastroacid=['gastroacid'];assert.equal(h.power('drillrun').value,120);h.own.passives=[];assert.equal(h.power('drillrun').value,80);}finally{h.battle.destroy();}});
 it('does not infer an unrevealed opposing ability from species slots',()=>{const h=setup('',[],'Rhyperior');try{assert.equal(h.power('drillrun').value,80);h.p.ability='Hyper Drill';assert.equal(h.power('drillrun').value,120);assert(!h.power('drillrun').toString().includes('second hit:'));}finally{h.battle.destroy();}});
 it('selected Deep Bore respects Gastro Acid and Neutralizing Gas',()=>{const h=setup('Deep Bore');try{h.p.volatiles.gastroacid=['gastroacid'];assert.equal(h.power('drillrun').value,80);delete h.p.volatiles.gastroacid;h.battle.p2.active[0].ability='Neutralizing Gas';assert.equal(h.power('drillrun').value,80);}finally{h.battle.destroy();}});
 it('rendered hover labels per-hit power and avoids stat or STAB inflation',()=>{const h=setup('Hyper Drill');try{const m=Dex.moves.get('drillrun'),html=h.tips.showMoveTooltip(m,'',h.p,h.own);assert(html.includes('Base power: 120'),html);assert(!html.includes('second hit:'),html);h.own.stats.atk=999;assert.equal(h.power(m).value,120);}finally{h.battle.destroy();}});
 it('builder helper assumes no field and includes actual native passive',()=>{const effects=new Set(Dex.getPassiveAbilityEffects('powerdrill'));const m=Dex.moves.get('drillrun'),p=Dex.getDrillPowerProfile(m,n=>effects.has(toID(n)));assert.equal(p.text,'120 BP from Power Drill');assert(!fs.readFileSync('play.pokemonshowdown.com/js/client-teambuilder.js','utf8').includes('contextual-move-details'));});
 if(serverRoot){
 const {buildCalculatorBattle,validateScenario}=require(path.join(serverRoot,'dist/sim/custom-calculator'));
 for(const ability of ['Power Drill','Deep Bore','Hyper Drill','Dual Wield'])for(const field of fields)for(const sharp of [false,true])for(const gameType of ['singles','freeforall'])it('actual engine component parity '+ability+'/'+field+'/sharp='+sharp+'/'+gameType,()=>{
  const result=buildCalculatorBattle(validateScenario({format:'gen9nofieldsinglesgame',move:'drillrun',actors:Array.from({length:4},(_,i)=>({species:'Mew',ability:i?'No Ability':ability}))}),0),b=result.battle,p=result.mons[0],q=result.mons[1];
  try{b.gameType=gameType;b.field.terrain=field;p.getPassives=()=>sharp?['sharpness','powerdrill']:[];for(const id of ['drillrun','horndrill','stoneedge']){const m=b.dex.getActiveMove(id);if(sharp)m.flags={...m.flags,slicing:1};b.singleEvent('ModifyMove',p.getAbility(),p.abilityState,m,p,q);b.runEvent('ModifyMove',p,q,m,m);const clientMove={...Dex.moves.get(id),flags:{...m.flags}};const has=n=>p.hasAbilityOrPassive(toID(n));const copies=(p.getPassives().includes('powerdrill')?1:0)+(p.hasAbility('powerdrill')?1:0);const profile=Dex.getDrillPowerProfile(clientMove,has,field,gameType,copies);for(let hit=1;hit<=(m.multihitType==='dualwield'?2:1);hit++){m.hit=hit;const actual=b.runEvent('BasePower',p,q,m,10000);const saved=p.ability,savedPassives=p.getPassives;p.ability='noability';p.getPassives=()=>[];const baseline=b.runEvent('BasePower',p,q,{...m,multihitType:undefined,dualWieldBoosted:undefined},10000);p.ability=saved;p.getPassives=savedPassives;const predicted=(profile?.hits[hit-1]??1)*baseline;assert(Math.abs(actual-predicted)<=3,id+' hit '+hit+': '+actual+' vs '+predicted);}}}finally{b.destroy();}
 });
 }
});
