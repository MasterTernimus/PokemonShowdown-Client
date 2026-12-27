'use strict';
const assert = require('assert').strict, fs = require('fs');
require('./battle.test');
function Room() {}
Room.prototype.updateControls = function () {};
Room.prototype.setControlsHTML = function () {};
const source = fs.readFileSync('play.pokemonshowdown.com/js/client-battle.js', 'utf8');
const start = source.indexOf('// The status rail only reads public protocol state');
assert(start >= 0);
const escapeHTML = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
new Function('BattleRoom', 'BattleLog', 'Dex', 'toID', source.slice(start))(Room, {escapeHTML}, Dex, toID);
describe('Public battle effects rail', () => {
 let battle;
 afterEach(() => battle?.destroy());
 function room(lines) {
  battle = new Battle({debug: true, log: ['|gen|9', '|gametype|doubles', '|player|p1|One', '|player|p2|Two', ...lines]});
  const r = new Room(); r.battle = battle; r.side = 'p1'; return r;
 }
 it('counts down team stars, escapes their creator, and removes each side independently', () => {
  const r = room(['|turn|1', '|-sidestart|p1: One|White Star|[turns] 3|[of] p1a: <Idol>|[silent]',
   '|-sidestart|p2: Two|Black Star|[turns] 3|[of] p2b: Slowking|[silent]']);
  const html = r.publicBattleEffectsHTML();
  for (const text of ['☆ White Star','★ Black Star','25% less','25% power','3 turns','&lt;Idol&gt;','⅛ HP','Slowking']) {
   assert(html.includes(text),text);
  }
  assert(!html.includes('<Idol>'));
  battle.add('|upkeep');
  assert.equal(battle.p1.sideConditions.whitestar[2],2);
  battle.add('|-sideend|p1: One|White Star|[silent]');
  assert(!r.publicBattleEffectsHTML().includes('White Star'));
  assert(!battle.p1.starSources.whitestar && battle.p2.sideConditions.blackstar);
 });
 it('shows fields, all supported room effects and both sides without a collapsed menu', () => {
  const r = room(['|-fieldstart|Rocky Terrain|[turns] 0', '|-fieldstart|Trick Room|[turns] 4', '|-fieldstart|Wonder Room|[turns] 3', '|-fieldstart|Magic Room|[turns] 2', '|-fieldstart|Gravity|[turns] 5', '|-sidestart|p1: One|move: Reflect', '|-sidestart|p1: One|move: Tailwind|[turns] 2', '|-sidestart|p2: Two|move: Light Screen|[turns] 3', '|-sidestart|p2: Two|move: Aurora Veil']);
  const before = JSON.stringify([battle.pseudoWeather, battle.p1.sideConditions, battle.p2.sideConditions]);
  const html = r.publicBattleEffectsHTML();
  for (const name of ['Rocky Terrain', 'Persistent', 'Trick Room', 'Wonder Room', 'Magic Room', 'Gravity', 'Reflect', 'Light Screen', 'Aurora Veil', 'Tailwind', 'Your side', 'Opponent']) assert(html.includes(name), name);
  assert(html.includes('5 or 8 turns'));
  assert(html.includes('>2 turns<'));
  assert(!html.includes('2 or 2'));
  assert(!html.includes('<details'));
  assert.equal(JSON.stringify([battle.pseudoWeather, battle.p1.sideConditions, battle.p2.sideConditions]), before);
 });
 it('shows the announced return field alongside its public timer', () => {
  const r = room(['|-fieldstart|Fairy Tale Terrain|[turns] 2', "|fieldreturn|fairytaleterrain|Dragon's Den Terrain"]);
  assert.match(r.publicBattleEffectsHTML(), /Returns to Dragon.s Den/);
  assert.match(r.publicBattleEffectsHTML(), />2 turns</);
 });
 it('opens a field-only preview with Field Notes and uses the public Gravity timer', () => {
  const r = room(['|-fieldstart|move: Gravity|[turns] 4', '|-fieldstart|Starlight Arena Terrain',
   '|fieldreturn|starlightarenaterrain|gravity-active']);
  const closed = r.publicBattleEffectsHTML();
  assert.match(closed, /name="toggleFieldPreview" aria-expanded="false"/);
  assert.doesNotMatch(closed, /class="field-return-preview"/);
  r.fieldPreviewOpen = true;
  const open = r.publicBattleEffectsHTML();
  assert.match(open, /Starlight Arena · 4 turns/);
  assert.match(open, /New World returns when Gravity ends/);
  assert.match(open, /name="openFieldGuide" value="starlightarenaterrain">Field Notes/);
 });
 it('uses only public clock bounds to forecast Gravity under a temporary field', () => {
  const r = room(['|-fieldstart|move: Gravity', '|-fieldstart|Cave Terrain', '|fieldreturn|caveterrain|gravity-covered']);
  assert.match(r.publicBattleEffectsHTML(), /if Gravity lasts longer/);
  battle.runMinor(['-fieldstart', 'Cave Terrain'], {turns: '2'});
  assert.match(r.publicBattleEffectsHTML(), /Starlight Arena, then New World/);
  battle.runMinor(['-fieldstart', 'move: Gravity'], {turns: '2'});
  assert.match(r.publicBattleEffectsHTML(), /Returns to New World/);
 });
 it('distinguishes unknown legacy replay destinations, permanent fields, and public alternatives', () => {
  const r = room(['|-fieldstart|Rocky Terrain']);
  r.fieldPreviewOpen = true;
  assert.match(r.publicBattleEffectsHTML(), /Return field unknown/);
  battle.add('|fieldreturn|rockyterrain|persistent'); battle.seekTurn(Infinity);
  assert.match(r.publicBattleEffectsHTML(), /Rocky · Persistent/);
  assert.match(r.publicBattleEffectsHTML(), /No timed return/);
  battle.add('|-fieldstart|Cave Terrain'); battle.add('|fieldreturn|caveterrain|possible:Starlight Arena Terrain/Rocky Terrain');
  battle.seekTurn(Infinity);
  assert.match(r.publicBattleEffectsHTML(), /Starlight Arena or Rocky/);
 });
 it('counts a restored Starlight timer once per turn, with and without upkeep lines', () => {
  for (const upkeep of [true, false]) {
   const r = room(['|turn|1', '|-fieldstart|Cave Terrain|[turns] 2', '|turn|2',
    '|-fieldstart|Starlight Arena Terrain|[turns] 3|[ticked]', ...(upkeep ? ['|upkeep'] : []), '|turn|3']);
   assert.match(r.publicBattleEffectsHTML(), />3 turns</);
   battle.add(upkeep ? '|upkeep' : '|turn|4'); battle.seekTurn(Infinity);
   assert.match(r.publicBattleEffectsHTML(), />2 turns</);
   battle.destroy(); battle = null;
  }
 });
 it('shows a held field without an expiry promise and restores its timer on release', () => {
  const r = room(["|-fieldstart|Dragon's Den Terrain|[turns] 1", '|fieldreturn|dragonsdenterrain|held']);
  assert.match(r.publicBattleEffectsHTML(), /Field held in place/);
  assert.doesNotMatch(r.publicBattleEffectsHTML(), /Returns to|1 turn/);
  battle.add('|fieldreturn|dragonsdenterrain|Rocky Terrain|[turns] 1'); battle.seekTurn(Infinity);
  assert.match(r.publicBattleEffectsHTML(), /Returns to Rocky/);
  assert.match(r.publicBattleEffectsHTML(), />1 turn</);
 });
 it('keeps normal Tailwind at four, follows turn counters and removes ended effects', () => {
  const r = room(['|-sidestart|p1: One|move: Tailwind']);
  assert(r.publicBattleEffectsHTML().includes('>4 turns<'));
  battle.runMinor(['-sidestart', 'p1: One', 'move: Tailwind'], {turns: '2'});
  assert(r.publicBattleEffectsHTML().includes('>2 turns<'));
  battle.updateTurnCounters();
  assert(r.publicBattleEffectsHTML().includes('>1 turn<'));
  battle.runMinor(['-sideend', 'p1: One', 'move: Tailwind'], {});
  assert.equal(r.publicBattleEffectsHTML(), '');
 });
 it('preserves genuine uncertainty and formats equal weather bounds once', () => {
  const r = room([]); battle.weather = 'raindance'; battle.weatherMinTimeLeft = 5; battle.weatherTimeLeft = 8;
  assert(r.publicBattleEffectsHTML().includes('5 or 8 turns'));
  battle.weatherMinTimeLeft = battle.weatherTimeLeft = 2;
  const html = r.publicBattleEffectsHTML();
  assert(html.includes('>2 turns<')); assert(!html.includes('2 or 2'));
 });
 it('labels the real player side correctly after perspective reversal', () => {
  const r = room(['|-sidestart|p1: One|move: Reflect', '|-sidestart|p2: Two|move: Tailwind']);
  battle.setViewpoint('p2');
  const html = r.publicBattleEffectsHTML();
  assert(html.indexOf('data-side="p2"') < html.indexOf('data-side="p1"'));
  assert(/data-side="p1"><strong>Your side/.test(html));
  assert(/data-side="p2"><strong>Opponent/.test(html));
 });
 it('escapes public trainer names and supports untimed hazard layers', () => {
  const r = room(['|-sidestart|p1: One|move: Spikes', '|-sidestart|p1: One|move: Spikes']);
  r.side = ''; battle.p1.name = '<unsafe>';
  const html = r.publicBattleEffectsHTML();
  assert(html.includes('&lt;unsafe&gt;')); assert(!html.includes('<unsafe>'));
  assert(html.includes('Spikes ×2'));
 });
});
