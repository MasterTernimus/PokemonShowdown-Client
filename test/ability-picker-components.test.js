const assert = require('assert').strict;
const fs = require('fs');
const vm = require('vm');
require('./battle.test');
const BattleLog = new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-log.js', 'utf8') + '\nreturn BattleLog;')();
describe('Component-first Team Builder ability rows', () => {
 let search;
 before(() => {
  const window = {};
  vm.runInNewContext(fs.readFileSync('play.pokemonshowdown.com/js/search.js', 'utf8'), {
   window, jQuery() {}, Dex, toID, BattleLog,
  });
  search = Object.create(window.BattleSearch.prototype); search.renderAll = true;
 });
 function visible(ability) {
  const html = search.renderAbilityRow(ability, 0, 0);
  return html.replace(/ title="[^"]*"/g, '').replace(/<button[\s\S]*?<\/button>/g, '');
 }
 it('keeps the quick guide and full mechanics behind the info button', () => {
  const guides = require('../server-data-sync-manifest.json').snapshot.abilityGuides;
  for (const [id, guide] of Object.entries(guides)) {
   const ability = Dex.abilities.get(id);
   const row = search.renderAbilityRow(ability, 0, 0);
   assert.equal(Dex.getAbilityDisplayDetails(ability).shortDesc, guide.summary, id);
   assert(row.includes('data-summary="' + BattleLog.escapeHTML(guide.summary) + '"'), id);
   assert(!row.split('<button')[0].includes('data-description='), id);
   if (guide.points) assert(row.includes('data-guide="' + BattleLog.escapeHTML(guide.points.join('\n')) + '"'), id);
  }
  const artillery = Dex.abilities.get('heavyartillery');
  assert(visible(artillery).includes('1.75×, or 2× with Full Output'));
  assert(!visible(artillery).includes('designated primary target'));
  assert(search.renderAbilityRow(artillery, 0, 0).includes('designated primary target'));
  assert(visible(Dex.abilities.get('thundergod')).includes('1.5× power'));
  assert.equal(Dex.getAbilityGuide({...artillery, desc: 'Different mechanics'}), undefined);
 });
 it('lists passive perks once and preserves the selected ability’s other effects', () => {
  const pairs = [
   ['crobat', 'shadowretainer', 'Infiltrator', 'Shadow Passage'],
   ['crobatalt', 'shadowretainer', 'Infiltrator', 'Shadow Passage'],
   ['chandelure', 'worldinashes', 'Infiltrator', 'Great Fire'],
   ['electivire', 'thundergod', 'Static', 'Electric'],
   ['pawmot', 'thundergod', 'Static', 'Electric'],
   ['farfetchd', 'azureflash', 'Sharpness', 'Azure Sever'],
   ['vanilluxe', 'frozendevotion', 'Ice Body', 'Revisions'],
   ['noivern', 'echofiend', 'Soundproof', 'sound'],
   ['chimechomega', 'windchime', 'Levitate', 'Heal Bell'],
   ['drednawgmax', 'warship', 'Strong Jaw', 'Swift Swim'],
   ['gallademega', 'sacrededge', 'Sharpness', 'Divine Favor'],
   ['garchompbattlebond', 'apexbond', 'Rough Skin', 'Supreme Overlord'],
   ['dewgong', 'frozenpromise', 'Ice Body', 'Glaciation'],
   ['politoed', 'aevianking', 'Water Absorb', 'Guardian Presence'],
   ['salazzlemega', 'corrosiveburn', 'Oblivious', 'Mutable Flesh'],
   ['weavilemega', 'froststalker', 'Stakeout', 'Feeding Frenzy'],
   ['torkoal', 'smolderingshroud', 'White Smoke', 'Sp. Atk'],
  ];
  try {
   for (const [species, id, shared, perk] of pairs) {
    const ability = Dex.abilities.get(id);
    const original = ability.desc;
    search.engine = {typedSearch: {species}, dex: Dex};
    const row = search.renderAbilityRow(ability, 0, 0);
    assert(!row.includes(shared), species + ' repeats ' + shared);
    assert(row.includes(perk), species + ' missing ' + perk);
    assert.equal(Dex.getAbilityDisplayDetails(ability).desc, original, id);
   }
   search.engine = {typedSearch: {species: 'greninja'}, dex: Dex};
   assert(visible(Dex.abilities.get('shadowretainer')).includes('Infiltrator'));
   for (const species of ['basculegion', 'basculegionf']) {
    const details = Dex.getAbilityDisplayDetails(Dex.abilities.get('supremeoverlord'), Dex.species.get(species).passives, species);
    assert.match(details.desc, /At 4, flinch protection already applies/);
    assert.match(details.desc, /Five actual allied faints restore 1\/4 HP once/);
   }
  } finally { delete search.engine; }
 });
 it('shows named components before the extra effect for Void Crossing', () => {
  const html=visible(Dex.abilities.get('voidcrossing'));
  assert(html.includes('class="result abilityresult"'));
  assert(visible(Dex.abilities.get('blazingmane')).includes('Flash Fire'));
  assert(visible(Dex.abilities.get('cactuschorus')).includes('Grass'));
  assert(Dex.getAbilityEffects('cactuschorus').has('windpower'));
  assert(!Dex.getAbilityEffects('cactuschorus').has('soundproof'));
  assert(html.includes('Magic Guard + Infiltrator'));
  assert(html.indexOf('Magic Guard + Infiltrator') < html.indexOf('Ghost hits or Power Gem'));
 });
 it('shows Atrocity with its approved Blazing Monarch and Magma Armor packages without a redundant Self Sufficient label', () => {
  const html=visible(Dex.abilities.get('atrocity'));
  assert(html.includes('Blazing Monarch'));assert(!html.includes('Tough Claws')); assert(html.includes('Magma Armor')); assert(!html.includes('Fire Ward'));
  assert(!html.includes('Self Sufficient'));
 });
 it('renders canonical components for every composite and removes filler', () => {
  const snapshot=require('../server-data-sync-manifest.json').snapshot;
  for (const [id,parts] of Object.entries(snapshot.displayComponents)) {
   const ability=Dex.abilities.get(id),html=visible(ability);
   for(const part of parts) assert(html.includes(BattleLog.escapeHTML(Dex.abilities.get(part).name)),id+': '+part);
   if(parts.length) assert(!html.includes('Combines the listed abilities.'),id);
  }
 });
 it('keeps the renamed Slowking passive separate from canonical Curious Medicine', () => {
  const a=Dex.abilities.get('eldritchremedy');assert.equal(a.name,'Curious Medicine');assert.equal(a.id,'eldritchremedy');assert.equal(Dex.abilities.get('Curious Medicine').id,'curiousmedicine');
  const html=search.renderAbilityRow(a,0,0);assert(html.includes('Own Tempo'));assert(html.includes('ability|Eldritch Remedy'));assert(a.desc.includes('Eerie Spell'));
 });
 it('keeps standalone summaries and non-Team Builder rendering intact', () => {
  const a=Dex.abilities.get('levitate');assert(visible(a).includes(BattleLog.escapeHTML(a.shortDesc)));
  search.renderAll=false;
  assert(!visible(Dex.abilities.get('voidcrossing')).includes('ability-components'));
  search.renderAll=true;
 });
});


describe('Readable full ability descriptions', () => {
 it('preserves stat names, decimal multipliers and exception sentences', () => {
  assert.deepEqual(Dex.getAbilityDescriptionLines('Raises Sp. Atk by 1. Moves gain 1.3x power; misses do not spend the use. Switching resets it.'), [
   'Raises Sp. Atk by 1', 'Moves gain 1.3x power', 'misses do not spend the use', 'Switching resets it.',
  ]);
 });
 it('shows Pollen Bloom components and ally protection', () => {
  assert.deepEqual(Dex.getAbilityDisplayComponents('pollenbloom'), ['thickfat', 'aromaveil']);
  const text = Dex.abilities.get('pollenbloom').desc;
  assert(text.includes('Aroma Veil')); assert(!/drain|chip/i.test(text));
 });
});
