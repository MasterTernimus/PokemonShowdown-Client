const assert = require('assert').strict;
require('./battle.test');
const expected = require('./fixtures/ability-description-audit.json');
const followup = require('./fixtures/audit-followup-approved-metadata.json');

describe('Composite description client parity', () => {
 it('matches current server effect-search identities independently of description wording', () => {
  const expected = require('./helpers/server-component-expectations.cjs');
  for (const id of Object.keys(expected.snapshot.components)) {
   assert.deepEqual([...Dex.getAbilityEffects(id)].sort(), expected.effects(id), id);
  }
 });
 let savedAliases;
 beforeEach(() => {savedAliases = global.BattleAliases; global.BattleAliases = {...savedAliases, shadowguard: 'Void Craft'};});
 afterEach(() => {global.BattleAliases = savedAliases;});
 it('matches all simulator summaries, installed data and manifest', () => {
  const raw = require('../play.pokemonshowdown.com/data/abilities.js').BattleAbilities;
  const snapshot = require('../server-data-sync-manifest.json').snapshot.abilities;
  // Wording is intentionally concise and evolves independently of mechanics.
  // Exact package/absence assertions remain in the dedicated ability tests.
  for (const [id, text] of Object.entries(snapshot)) for (const key of ['shortDesc', 'desc']) {
   assert.equal(Dex.abilities.get(id)[key], text[key], id + ' hover/selector');
   assert.equal(raw[id][key], text[key], id + ' installed');
   assert.equal(typeof text[key], 'string', id + ' ' + key);
   assert(text[key].trim(), id + ' empty ' + key);
  }
 });
 it('shows approved direct passives, slots and base stats independently of generated metadata', () => {
  const raw = require('../play.pokemonshowdown.com/data/pokedex.js').BattlePokedex;
  const snapshot = require('../server-data-sync-manifest.json').snapshot.species;
  for (const [table, property] of [['passives', 'passives'], ['abilities', 'abilities'], ['stats', 'baseStats'], ['types', 'types']]) {
   for (const [id, previous] of Object.entries(followup[table])) {
    const roster = require('./fixtures/current-roster-approved.json');
    const overlays = require('./fixtures/mega-approval-overlays');
    const value = table === 'abilities' ? overlays.abilities(id, previous) : roster[table]?.[id] || previous;
    assert.deepEqual(Dex.species.get(id)[property], value, id + ' Dex ' + property);
    if (property !== 'passives') assert.deepEqual(raw[id][property], value, id + ' installed ' + property);
    assert.deepEqual(snapshot[id][property], value, id + ' manifest ' + property);
   }
  }
  assert.equal(Dex.species.get('beautifly').bst, 480);
  assert(!Dex.getAbilityEffects('carrionwatch').has('unnerve'));
  assert.equal(Dex.species.get('delcatty').bst, 540);
 });
 it('resolves renamed aliases and nested identities without repeated effects', () => {
  assert.deepEqual([...Dex.getAbilityEffects('shadowguard')].sort(), [...Dex.getAbilityEffects('voidcraft')].sort());
  const effects = [...Dex.getAbilityEffects('toxicbloom')];
  for (const id of ['pollenbloom', 'thickfat']) assert.equal(effects.filter(x => x === id).length, 1);
  assert(!Dex.getAbilityEffects('verdantdrake').has('limber'));
  assert(Dex.getAbilityEffects('verdantdrake').has('infiltrator'));
  assert.deepEqual(Dex.species.get('skarmory').abilities, {"0":"Fresh Plumage","1":"Sturdy","H":"Burning Quake"});
  assert.deepEqual(Dex.species.get('espathra').abilities, {"0":"Opportunist","1":"Transfixing Gaze","H":"Speed Boost"});
  assert.deepEqual(Dex.species.get('ursaluna').abilities, {"0":"Raging Beast","1":"Bulletproof","H":"Territorial"});
  assert.deepEqual(Dex.species.get('emboar').abilities, {"0":"Controlled Fury","1":"Thick Fat","H":"Brute Force"});
  assert.deepEqual(Dex.species.get('emboaralt').abilities, {"0":"Controlled Fury","1":"Thick Fat","H":"Brute Force"});
  assert.deepEqual(Dex.species.get('salazzle').abilities, {"0":"Corrosion","1":"Venom Ignition","H":"Mutable Flesh"});
  assert.deepEqual(Dex.species.get('volcarona').abilities, {"0":"Cinder Scales","1":"Shield Dust","H":"Dawn Herald"});
  const monkey = Dex.species.get('ambipom');
  assert.deepEqual(monkey.abilities, {0:'Whiplash', 1:'Technician', H:'Unseen Hands'});
  assert.deepEqual(monkey.passives, ['twintails']);
  const cow = Dex.species.get('miltank');
  assert.deepEqual(cow.abilities, {0:'Dairy Duty', 1:'Barnstormer', H:'Pasture Guard', S:'Holy Cow'});
  assert.deepEqual(cow.passives, ['moomoomagic']);
  const zebra = Dex.species.get('zebstrika');
  assert.deepEqual(zebra.abilities, {0:'Solar Power', 1:'Lightning Rod', H:'Speed Boost'});
  assert.deepEqual(zebra.passives, ['thundergod']);
  assert(Dex.getAbilityEffects('thundergod').has('static'));
  assert.equal(Dex.species.get('araquanid').bst, 485);
  assert.deepEqual([...Dex.getAbilityEffects('corrosiveburn')].sort(), ['corrosion', 'corrosiveburn', 'mutableflesh', 'oblivious', 'stickyhold', 'venomignition']);
  assert(!Dex.getAbilityEffects('aeviantoxin').has('merciless'));
  assert(Dex.getAbilityEffects('aeviantoxin').has('crimsonscorpion'));
  for (const id of ['poisontouch', 'merciless']) assert(Dex.getAbilityEffects('venominstinct').has(id));
  assert(Dex.getAbilityEffects('verdantdrake').has('regenerator'));
  assert(Dex.getAbilityEffects('greatmarsh').has('toxicchain'));
  assert.equal(Dex.abilities.get('fluffycraft').id,'silkensalvo');assert(!Dex.getAbilityEffects('fluffycraft').has('naturalcure'));
  assert.deepEqual([...Dex.getAbilityEffects('dawnherald')].sort(), ['dawnherald', 'drought']);
 });
});
