'use strict';
const assert=require('assert').strict;
const loadDex=require('./helpers/isolated-dex.cjs');
const {Dex}=loadDex();
const table=require('../play.pokemonshowdown.com/data/teambuilder-tables').BattleTeambuilderTable;
describe('Talonflame and Safeguard synchronized client data',()=>{
 it('shows Flame Body as the passive and Gale Wings as an option',()=>{
  const s=Dex.species.get('talonflame');
  assert.deepEqual(Array.from(s.passives),['flamebody']);
  assert.equal(s.abilities.H,'Scorch Sweep');
  assert.equal(s.abilities[0],'Gale Wings');
  assert(Dex.hasAbilityEffect(s,'flamebody'));
 });
 it('includes current-generation Safeguard for the requested support roster',()=>{
  for(const id of ['mawile','floetteeternal','florges','florgesreborn','vileplume','exeggutor','exeggutoralola','chansey','tangela','chikorita','bayleef','meganium','hoppip','skiploom','blissey','roselia','budew','roserade','audino','swadloon','petilil','lilliganthisui','alomomola','spritzee','aromatisse','fomantis','lurantistotem','bounsweet','steenee','hatenna','hattrem','hatterene','zarude','zarudedada','embirch']) {
   assert(table.learnsets[id]?.safeguard?.includes('9'),id);
  }
 });
});
