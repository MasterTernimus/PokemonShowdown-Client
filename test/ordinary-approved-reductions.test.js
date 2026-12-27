'use strict';
const assert=require('assert').strict,fs=require('fs');require('./battle.test');
const {BattleTooltips}=new Function(fs.readFileSync('play.pokemonshowdown.com/js/battle-tooltips.js','utf8')+'\nreturn {BattleTooltips};')();
describe('Approved ordinary and selected Mega reductions UI',()=>{
 it('exports the three actual primitives while keeping their native passives',()=>{for(const[id,slot,ability,passive]of [['ferrothorn','H','Stamina','ironbarbs'],['seismitoad','H','Marsh Hide','mirechorus'],['klefki','0','Adhesive Armor','prankster']]){const s=Dex.species.get(id);assert.equal(s.abilities[slot],ability);assert.deepEqual(s.passives,[passive]);}});
 it('does not advertise removed composite benefits',()=>{for(const[id,removed]of [['apexpredator','dragonize'],['sunsovereign','unboundblaze'],['spiralevolution','dualwield'],['joyride','vitalspirit'],['ancientbloom','effectspore'],['snowpack','toughclaws'],['stillwaters','magicguard'],['toxicsink','invigorate'],['seafiend','waterbubble'],['toxicspines','ironbarbs']]){assert(!Dex.getAbilityEffects(id).has(removed),id);assert(!Dex.getAbilityDisplayComponents(id).includes(removed),id);}});
 it('keeps Sea Fiend Fire resistance without exposing full Water Bubble or inflating offense',()=>{assert.equal(BattleTooltips.getTypeAbilityWeakness('Fire','seafiend'),0.5);assert.equal(BattleTooltips.getTypeAbilityWeakness('Water','seafiend'),1);assert(!Dex.getAbilityEffects('seafiend').has('waterbubble'));});
 it('describes Joyride Fighting bonus separately from removed sleep protection',()=>{const a=Dex.abilities.get('joyride');assert(a.desc.includes('1.3x Attack or Sp. Atk'));assert(!Dex.getAbilityEffects('joyride').has('vitalspirit'));assert(!Dex.getAbilityDisplayComponents('joyride').includes('vitalspirit'));});
 it('preserves the explicitly protected Froslass, Yanmega and Arcanine effects',()=>{assert(/curses each surviving foe/i.test(Dex.abilities.get('hauntingveil').desc));assert(/Tailwind/.test(Dex.abilities.get('slipstream').desc));assert(/Extreme Speed has 1.5x power/.test(Dex.abilities.get('livinglegend').desc));});
 it('replaces Fortress Shell chip with attack accuracy',()=>{const a=Dex.abilities.get('fortressshell');assert(a.desc.includes('all moves gain 10% accuracy'));assert(!/chip|1\/16, 2\/16/.test(a.desc));assert(!Dex.getAbilityEffects('fortressshell').has('selfsufficient'));});
});

describe('October 19 passive metadata',()=>{it('exports restored Hydra Heart and migrated Maractus/Corsola packages',()=>{assert(Dex.getAbilityEffects('hydraheart').has('stamina'));assert(Dex.getAbilityDisplayComponents('hydraheart').includes('stamina'));assert.deepEqual(Dex.species.get('maractus').passives,['cactuschorus']);assert.equal(Dex.species.get('maractus').abilities[1],'Oasis Thorns');for(const id of ['corsola','corsolareborn'])assert.deepEqual(Dex.species.get(id).passives,['naturalrecovery']);assert(Dex.getAbilityEffects('witheringshell').has('crumblingshell'));for(const id of ['stickyhold','raindish'])assert(!Dex.getAbilityEffects('witheringshell').has(id),id);for(const id of ['naturalrecovery','naturalcure','regenerator'])assert(!Dex.getAbilityDisplayComponents('witheringshell').includes(id),id);});});

describe('Dodrio and Seismitoad October 19 approval',()=>{it('exports the selected slots, preserved passives and full component identities',()=>{assert.equal(Dex.species.get('dodrio').abilities.H,'Guts');assert.deepEqual(Dex.species.get('dodrio').passives,['triplethreat']);for(const id of ['earlybird','keeneye','innerfocus'])assert(Dex.getAbilityEffects('triplethreat').has(id),id);for(const id of ['waterabsorb','poisonpoint'])assert(Dex.getAbilityEffects('marshhide').has(id),id);assert.equal(Dex.species.get('seismitoad').abilities.H,'Marsh Hide');});});

describe('Ancient Bloom corrected components',()=>{it('exports all three components and accurate healing/support descriptions',()=>{for(const id of ['pollenbloom','friendguard']){assert(Dex.getAbilityEffects('ancientbloom').has(id),id);assert(Dex.getAbilityDisplayComponents('ancientbloom').includes(id),id);}assert(!Dex.getAbilityEffects('ancientbloom').has('effectspore'));const d=Dex.abilities.get('ancientbloom').desc;assert(d.includes('25%'));assert(!Dex.getAbilityEffects('ancientbloom').has('selfsufficient'));});});

describe('October 19 Gmax corrections',()=>{it('exports Fortress Shell with Tidal Monarch and Friend Guard',()=>{for(const id of ['stalwart','friendguard'])assert(Dex.getAbilityEffects('fortressshell').has(id),id);assert(Dex.getAbilityEffects('fortressshell').has('raindish'));assert(Dex.getAbilityEffects('waterbarrage').has('raindish'));assert(!Dex.getAbilityEffects('fortressshell').has('powerspot'));assert(!Dex.getAbilityEffects('fortressshell').has('dualwield'));for(const id of ['friendguard','powerspot'])assert(Dex.getAbilityEffects('guardianpresence').has(id));});it('exports Burning Crown exact components and keeps reduction out of concise prose only',()=>{for(const id of ['unboundblaze','levitate'])assert(Dex.getAbilityEffects('burningcrown').has(id),id);for(const id of ['intimidate','whitesmoke','moldbreaker','filter'])assert(!Dex.getAbilityEffects('burningcrown').has(id),id);assert(!Dex.abilities.get('burningcrown').shortDesc.includes('20%'));assert(Dex.abilities.get('burningcrown').desc.includes('20%'));});it('describes Dragon Rend Cave conversion',()=>{assert(Dex.moves.get('dragonrend').desc.includes('Cave'));});});

describe('Flygon Mega ability tooltips', () => {
 it('shows the sand pivot and screen-piercing sound effects', () => {
  for (const [id, ability, parts, desc] of [
   ['flygonmega', 'desertspirit', ['desertspirit', 'overcoat', 'sandstream'], /pivot move.*switches the user out/],
   ['flygonmegaz', 'tremor', ['resonanceforce', 'shielddust', 'tremor'], /Seismic Pressure/],
  ]) {
   assert.deepEqual(Dex.species.get(id).passives, ['levitate']);
   assert.match(Dex.abilities.get(ability).desc, desc);
   assert.deepEqual([...Dex.getAbilityEffects(ability)].sort(), parts);
  }
 });
});

describe('Mega Meowstic support and offense', () => {
 it('shows Psychic Surge as the shared Mega passive and independent ability components', () => {
  for (const [id, name, parts] of [
   ['meowsticmmega', 'Alchemist Surge', ['alchemistsurge', 'friendguard', 'prankster']],
   ['meowsticfmega', 'Alchemist Sight', ['alchemistsight', 'competitive', 'emptylibrary', 'superluck', 'telepathy']],
  ]) {
   assert.deepEqual(Dex.species.get(id).passives, ['psychicsurge']);
   assert.equal(Dex.species.get(id).abilities[0], name);
   assert.deepEqual([...Dex.getAbilityEffects(Dex.abilities.get(name).id)].sort(), parts);
  }
 });
});

describe('Raging Flame and Flare Step', () => {
 it('displays the revised Electrode stats and utility choices without Brute Force', () => {
  for (const [id, ability, hidden] of [
   ['electrode', 'Galvanize', 'Flame Body'],
   ['electrodehisui', 'Chlorophyll', 'Overcoat'],
  ]) {
   const species = Dex.species.get(id);
   assert.equal(species.baseStats.spa, 100);
   assert.equal(species.baseStats.spe, 150);
   assert.deepEqual(species.abilities, {0: 'Noble Conduit', 1: ability, H: hidden});
  }
 });
 it('shows the retained effects on Torterra and both Electrodes', () => {
  for (const [name, kept, lost] of [
   ['Terra Legacy', ['hospitality', 'unaware'], 'proficient'],
   ['Noble Conduit', ['battery', 'aftermath'], 'solarpower'],
  ]) {
   const ability = Dex.abilities.get(name);
   const parts = Dex.getAbilityEffects(ability.id);
   for (const id of kept) assert(parts.has(id), id);
   assert(!parts.has(lost), lost);
   assert.doesNotMatch(ability.desc, /Same-type moves have 1.3x|effective sun/);
  }
 });
 it('shows Early Bird and Flying STAB on the ability and Speed Boost on Mega Blaziken', () => {
  const ability = Dex.abilities.get('Raging Flame');
  assert.match(ability.desc, /one layer of Spikes/);
  assert.match(ability.desc, /Fire and Fighting attacks, physical or special, and kicks of any type/);
  assert.match(ability.desc, /next opposing physical hit by 35%/);
  const parts = Dex.getAbilityEffects(ability.id);
  assert(parts.has('earlybird'));
  assert(parts.has('flyingstab'));
  for (const old of ['magmaarmor', 'innerfocus', 'speedboost', 'proficient', 'striker']) assert(!parts.has(old), old);
  assert.deepEqual(Dex.species.get('blazikenmega').passives, ['speedboost']);
 });
});

describe('Approved Raging and Crown names',()=>{it('resolves new and legacy names to the same canonical ability and exports full packages',()=>{for(const [name,id] of [['Raging Flame','blazingtempo'],['Raging Thicket','verdantdrake'],['Verdant Crown','ancientbloom'],['Tidal Crown','fortressshell'],['Virulence','toxicbloom'],['Bombardment','siegelauncher']]){assert.equal(Dex.abilities.get(name).id,id);assert.equal(Dex.abilities.get(id).name,name);}for(const [id,parts] of [['ragingflame',['earlybird','flyingstab']],['ragingthicket',['regenerator','infiltrator']],['ragingcurrent',['dryskin','damp']],['wisecounsel',['innerfocus','guardianpresence','friendguard','powerspot']]])for(const part of parts)assert(Dex.getAbilityEffects(Dex.abilities.get(id).id).has(part),id+' '+part);assert.equal(Dex.species.get('oranguru').abilities.S,"Witch's Counsel");assert.equal(Dex.species.get('blastoisemega').abilities[0],'Bombardment');});});

describe('Electabuzz and Magmar family rosters', () => {
 for (const [id, passive, ordinary, second, hidden] of [
  ['elekid', 'static', 'Motor Drive', 'Electromorphosis', 'Dynamo Heart'],
  ['electabuzz', 'static', 'Motor Drive', 'Electromorphosis', 'Dynamo Heart'],
  ['electivire', 'static', 'Motor Drive', 'Thunder God', 'Dynamo Heart'],
  ['magby', 'flamebody', 'Magma Armor', 'White Smoke', 'Furnace Heart'],
  ['magmar', 'flamebody', 'Magma Armor', 'White Smoke', 'Furnace Heart'],
  ['magmortar', 'flamebody', 'Magma Armor', 'Mega Launcher', 'Furnace Heart'],
 ]) it(id + ' shows its passive, regular abilities and any event slot', () => {
  const s = Dex.species.get(id);
  assert.deepEqual(s.passives,[passive]);
  assert.deepEqual(s.abilities,{0:ordinary,1:second,H:hidden});
  assert(Dex.getAbilityEffects(Dex.abilities.get(hidden).id).has('vitalspirit'));
 });
});

describe('Crosswire and Double Shock punching',()=>{it('exports Iron Fist/Inner Focus and the existing Double Shock punch flag',()=>{for(const id of ['ironfist','innerfocus'])assert(Dex.getAbilityEffects('crosswire').has(id));assert(!/stores? charges/i.test(Dex.abilities.get('crosswire').desc));assert.equal(Dex.moves.get('doubleshock').flags.punch,1);assert.equal(Dex.moves.get('doubleshock').category,'Physical');assert.equal(Dex.moves.get('doubleshock').basePower,120);});});

describe('Soul Escort and matching Vital Spirit packages',()=>{it('exports base-only Soul Escort and Volcanic Spirit legacy aliases',()=>{assert.deepEqual(Dex.species.get('dusknoir').passives,['pressure']);assert.deepEqual(Dex.species.get('dusknoirmega').passives,['pressure']);assert.equal(Dex.abilities.get('Volcanic Spirit').id,'blastchamber');assert.equal(Dex.abilities.get('Blast Chamber').name,'Volcanic Spirit');for(const id of ['galvanicspirit','blastchamber']){assert(Dex.getAbilityEffects(id).has('vitalspirit'));assert(Dex.abilities.get(id).desc.includes('actual category is Special'));}assert(Dex.abilities.get('soulescort').desc.includes('same battle slot'));});});
describe('Void Wrath approved Infiltrator',()=>{it('exports effective components and preserved Outrage behavior',()=>{for(const id of ['moldbreaker','infiltrator']){assert(Dex.getAbilityEffects('voidwrath').has(id));assert(Dex.getAbilityDisplayComponents('voidwrath').includes(id));}const a=Dex.abilities.get('voidwrath');assert(a.shortDesc.includes('Infiltrator'));assert(a.desc.includes('Outrage does not cause a rampage lock'));assert(a.desc.includes('Choice locks'));});});
describe('Grounded Instinct base Garchomp',()=>{it('exports the new name, components and passive without changing other forms',()=>{assert.equal(Dex.abilities.get('Grounded Instinct').id,'pyrousdominion');assert.equal(Dex.abilities.get('pyrousdominion').name,'Grounded Instinct');for(const id of ['eartheater','limber'])assert(Dex.getAbilityEffects('pyrousdominion').has(id));assert(!Dex.getAbilityEffects('pyrousdominion').has('pressure'));assert.deepEqual(Dex.species.get('garchomp').passives,['roughskin']);assert.equal(Dex.species.get('garchomp').abilities[0],'Grounded Instinct');assert.deepEqual(Dex.species.get('garchompmega').passives,['sharpness']);assert.equal(Dex.species.get('garchompmegaz').abilities[0],'Relentless Hunt');assert.equal(Dex.species.get('garchompbattlebond').abilities[0],'Apex Bond');});});
describe('Mega-Z Rough Skin and Levitate separation',()=>{it('exports Rough Skin in Includes and Levitate as passive',()=>{assert.deepEqual(Dex.species.get('garchompmegaz').passives,['levitate']);assert(Dex.getAbilityEffects('relentlesshunt').has('roughskin'));assert(!Dex.getAbilityEffects('relentlesshunt').has('levitate'));assert(Dex.getAbilityDisplayComponents('relentlesshunt').includes('roughskin'));assert(!Dex.getAbilityDisplayComponents('relentlesshunt').includes('levitate'));assert(Dex.abilities.get('roughskin').desc.includes('1/8'));});});
describe('Lunar Dread and Mind Eye selective removals',()=>{it('exports current components and accurate reduction descriptions',()=>{assert(!Dex.getAbilityEffects('lunardread').has('pressure'));assert(Dex.getAbilityEffects('lunardread').has('dishearten'));assert(Dex.getAbilityEffects('lunardread').has('insomnia'));assert(!/Self Sufficient|Heals 1\/16/.test(Dex.abilities.get('mindseye').desc));assert(Dex.abilities.get('mindseye').desc.includes('30%'));assert(Dex.getAbilityEffects('moonlithide').has('magicguard'));});});
describe('Wrath Shield Stamina replacement',()=>{it('shows Dauntless Shield and Self Repair separately from Bulletproof',()=>{assert.deepEqual([...Dex.getAbilityEffects('wrathshield')].sort(), ['dauntlessshield','selfrepair','wrathshield']);assert.deepEqual(Dex.species.get('chesnaughtmega').passives,['bulletproof']);});});
describe('Aegis Flame',()=>{it('keeps Magic Guard and Predestined End separate from passive Levitate',()=>{assert.deepEqual([...Dex.getAbilityEffects('astralwitchcraft')].sort(),['astralwitchcraft','magicguard','magician','predestinedend']);assert.deepEqual(Dex.species.get('delphoxmega').passives,['levitate']);assert(!Dex.getAbilityDisplayComponents('astralwitchcraft').includes('levitate'));});});
describe('Alolan Ninetales Cursed Body',()=>{it('exports Cursed Body instead of Crystal Ward without changing active slots',()=>{const s=Dex.species.get('ninetalesalola');assert.deepEqual(s.passives,['cursedbody']);assert.equal(s.abilities.S,'Frozen Promise');assert.equal(s.abilities[1],'Frozen Devotion');assert.equal(s.abilities.H,'Snow Warning');assert(Dex.abilities.get('cursedbody').desc.includes('Haunted'));assert(Dex.abilities.get('crystalward').exists);});});
describe('Hydreigon split and Spiral Power Drill',()=>{it('exports exact components and unchanged stats',()=>{assert(!Dex.getAbilityEffects('hydraflight').has('berserk'));assert(Dex.getAbilityEffects('worldbreaker').has('berserk'));assert(!Dex.getAbilityEffects('worldbreaker').has('merciless'));assert(Dex.getAbilityEffects('spiralevolution').has('powerdrill'));assert(!Dex.getAbilityEffects('spiralevolution').has('moldbreaker'));assert.deepEqual(Dex.species.get('hydreigon').baseStats,{hp:92,atk:105,def:90,spa:125,spd:90,spe:98});assert(Dex.abilities.get('worldbreaker').desc.includes('Fickle Beam'));});});
describe('Grafaiai Prankster passive',()=>{it('exports passive and retains approved Corrosion active slot',()=>{const s=Dex.species.get('grafaiai');assert.deepEqual(s.passives,['prankster']);assert.deepEqual(s.abilities,{0:'Unburden',1:'Toxic Signature',H:'Corrosion'});});});
describe('Base Jynx and Heracross changes',()=>{it('exports only the approved base changes',()=>{assert.deepEqual(Dex.species.get('jynx').passives,['icebody']);assert.deepEqual(Dex.species.get('jynxalt').passives,['icebody']);assert.deepEqual(Dex.species.get('heracross').passives,['swarm']);assert.equal(Dex.species.get('heracross').abilities.H,'Moxie');assert.deepEqual(Dex.species.get('heracrossmega').passives,['skilllink']);});});
describe('Spiral Evolution Power Drill preview',()=>{it('uses the existing drill preview multipliers',()=>{const has=name=>Dex.getAbilityEffects('spiralevolution').has(toID(name));for(const [field,want] of [['',1.5],['rockyterrain',2]]){const profile=Dex.getDrillPowerProfile(Dex.moves.get('drillrun'),has,field,'singles',1);assert(profile);assert.equal(profile.hits[0],want);}});});
describe('Mega Scolipede Shell Armor',()=>{it('exports Shell Armor for both Megas only',()=>{for(const id of ['scolipedemega','scolipedemegaazzy']){assert.deepEqual(Dex.species.get(id).passives,['shellarmor']);assert.equal(Dex.species.get(id).abilities[0],'Venom Bastion');}for(const id of ['scolipede','scolipedeazzy'])assert.deepEqual(Dex.species.get(id).passives,['venombrood']);});});
describe('Krookodile Controlled Fury',()=>{it('exports new passive without redesigning slots',()=>{const s=Dex.species.get('krookodile');assert.deepEqual(s.passives,['controlledfury']);assert.deepEqual(s.abilities,{
	0: 'Intimidate',
	1: 'Dread Jaw',
	H: 'Dune Hunter',
	S: 'Colourless King',
});});});
describe('Latest approved utility replacements',()=>{it('exports selected components and slots without new designs',()=>{assert(Dex.getAbilityEffects('frightfulwings').has('stormdrain'));assert(!Dex.getAbilityEffects('frightfulwings').has('owntempo'));assert(!Dex.getAbilityEffects('venomarmor').has('battlearmor'));assert(Dex.getAbilityEffects('venomarmor').has('dualwield'));assert.equal(Dex.species.get('grafaiai').abilities.H,'Corrosion');assert.equal(Dex.species.get('crustle').abilities.H,'Weak Armor');});});
describe('Base Grimmsnarl passive Tangling Hair',()=>{it('exports base and cosmetic changes while preserving Gmax',()=>{const s=Dex.species.get('grimmsnarl');assert.deepEqual(s.passives,['tanglinghair']);assert.deepEqual(s.abilities,{0:'Guts',1:'Prankster',H:'Frisk'});assert.equal(Dex.species.get('grimmsnarlazzy').abilities[0],'Guts');assert.equal(Dex.species.get('grimmsnarlgmax').abilities[0],'Wicked Snare');});});
describe('Alolan Raichu standard slots and passive',()=>{it('exports grounded lineup with Surge Surfer passive',()=>{const s=Dex.species.get('raichualola');assert.deepEqual(s.passives,['surgesurfer']);assert.deepEqual(s.abilities,{0:'Static',1:'Telepathy',H:'Mind Current'});assert.equal(Dex.species.get('raichu').abilities.H,'Lightning Rod');});});
describe('Vanilluxe Levitate and Ice Body',()=>{it('exports exact slots and passive',()=>{const s=Dex.species.get('vanilluxe');assert.deepEqual(s.passives,['icebody']);assert.deepEqual(s.abilities,{
	0: 'Weak Armor',
	1: 'Snow Warning',
	H: 'Slush Rush',
	S: 'Frozen Devotion',
});});});
describe('Scale Shelter utility rework',()=>{it('shows Overcoat and accuracy protection without damage reduction',()=>{const a=Dex.abilities.get('scaleshelter');assert(a.desc.includes('cannot lower its accuracy.'));assert(!/full.HP.*(?:less damage|reduction)/i.test(a.desc));assert(Dex.getAbilityEffects('scaleshelter').has('overcoat'));});});

describe('Thorn-Tempered and short binding metadata',()=>{it('syncs exact passive and descriptions',()=>{assert.deepEqual(Dex.species.get('skarmory').passives,['thorntempered']);assert(Dex.abilities.get('thorntempered').desc.includes('Brave Bird recoil still applies'));for(const id of ['desertsmark','barbedweb'])assert(Dex.moves.get(id).shortDesc.includes('next turn'));});});

describe('Binding expiry protocol',()=>{for(const id of ['Fire Spin', "Desert's Mark",'Barbed Web','Swarm Snare'])it(id+' retains explicit end turn and clears on end',()=>{const battle=new Battle({debug:true,log:['|init|battle','|gen|9','|gametype|singles','|switch|p1a: Charizard|Charizard, L100|100/100','|switch|p2a: Mew|Mew, L100|100/100','|turn|1','|-activate|p2a: Mew|move: '+id+'|[of] p1a: Charizard|[until] 2','|turn|2']});battle.seekTurn(Infinity);const p=battle.p2.active[0],key=toID(id);assert.equal(p.volatiles[key][1].expiresTurn,2);battle.add('|-end|p2a: Mew|'+id+'|[partiallytrapped]');battle.seekTurn(Infinity);assert(!p.volatiles[key]);battle.destroy();});});

describe('Approved Vendetta and poison armor revision',()=>{it('synchronizes exact abilities, components and text',()=>{assert.equal(Dex.species.get('mienshao').abilities.H,'Heavenly Restriction');assert(Dex.getAbilityEffects('vendetta').has('innerfocus'));assert(Dex.abilities.get('vendetta').desc.includes('Taunt'));assert(Dex.getAbilityEffects('venomarmor').has('dualwield'));assert(Dex.getAbilityEffects('toxicarmor').has('toxicboost'));assert(!Dex.abilities.get('toxicarmor').desc.includes('opposing Pokemon cannot lower its Attack'));assert(!Dex.abilities.get('infernaldominion').shortDesc.includes('Fire trap'));assert(Dex.moves.get('swarmsnare').desc.includes('following turn'));});});

describe('Mega Houndoom, Pelipper and Hydraulic Armor revision',()=>{it('syncs final passives and composite labels',()=>{assert.deepEqual(Dex.species.get('houndoommega').passives,['solarpower']);assert.deepEqual(Dex.species.get('houndoom').passives,['flashfire']);assert.deepEqual(Dex.species.get('pelipper').passives,['hydration']);for(const id of ['worldinashes','agonyflame'])assert(Dex.getAbilityEffects('hellfireeclipse').has(id));assert(!Dex.getAbilityEffects('hellfireeclipse').has('darkaura'));for(const id of ['solarpower','flashfire'])assert(!Dex.getAbilityDisplayComponents('hellfireeclipse').includes(id));assert(!Dex.abilities.get('hydraulicarmor').desc.includes('Every second'));assert(!Dex.abilities.get('hydraulicarmor').shortDesc.includes('counter'));});});

describe('Final birds, Solar Power, Iron Mountain and Curse metadata',()=>{it('matches approved assignments and components',()=>{assert.deepEqual(Dex.species.get('pidgeot').passives,['infiltrator']);assert.deepEqual(Dex.species.get('pidgeot').abilities,{0:'Updraft',1:'Gale Wings',H:'Wind Power'});assert.equal(Dex.species.get('pelipper').abilities[1],'Drizzle');assert(Dex.getAbilityEffects('ironmountain').has('bruteforce'));assert(!Dex.getAbilityEffects('ironmountain').has('suctioncups'));assert(Dex.abilities.get('solarpower').desc.includes('Attack and Sp. Atk'));assert(!/heals? (?:it|the holder|this Pokemon)/i.test(Dex.abilities.get('cursedmarionette').desc));assert(require('../play.pokemonshowdown.com/data/moves.js').BattleMovedex.curse.desc.includes('1/3'));});});

describe('Controlled Fury exact distribution',()=>{it('syncs passive and selected placements without changing Granbull or Mega Emboar',()=>{for(const id of ['tauros','taurospaldeacombat','taurospaldeablaze','taurospaldeaaqua','bouffalant'])assert.deepEqual(Dex.species.get(id).passives,['controlledfury']);for(const id of ['emboar','emboarego'])assert.equal(Dex.species.get(id).abilities[0],'Controlled Fury');assert.equal(Dex.species.get('emboarreborn').abilities[0],'Controlled Fury');assert.equal(Dex.species.get('emboarmega').abilities[0],'Heart of the Furnace');assert.deepEqual(Dex.species.get('granbull').passives,['rattled']);assert.equal(Dex.abilities.get('controlledfury').shortDesc,'Anger Point; no rampage lock or ending confusion.');});});

describe('Hitmonlee Kick Fiend passive',()=>{it('preserves selected options and replaces only Brute Force passive',()=>{assert.deepEqual(Dex.species.get('hitmonlee').passives,['kickfiend']);assert.deepEqual(Dex.species.get('hitmonlee').abilities,{0:'Unburden',1:'Ultra Instinct',H:'Springheel'});});});

describe('Mamoswine and Sylveon approved swaps',()=>{it('syncs Thick Fat passive and removes borrowed Snowpack reduction',()=>{assert.deepEqual(Dex.species.get('mamoswine').passives,['coldexpertise']);assert(Dex.getAbilityEffects('snowpack').has('icebody'));assert(!Dex.getAbilityEffects('snowpack').has('thickfat'));assert.equal(Dex.abilities.get('snowpack').shortDesc,'Ice Body.');});it('gives Sylveon Last Colour and keeps Soothing Presence',()=>{assert.deepEqual(Dex.species.get('sylveon').abilities,{0:'Competitive',1:'Soothing Presence',H:'Last Colour'});assert.deepEqual(Dex.species.get('sylveon').passives,['pixilate']);});});

describe('Palafin Hydrapple migration metadata',()=>{it('syncs slots passives and simplified Syrup components',()=>{for(const id of ['palafin','palafinhero']){assert.deepEqual(Dex.species.get(id).abilities,{0:'Sworn Duty',1:'Friend Guard',H:'Hydration'});assert.deepEqual(Dex.species.get(id).passives,['zerotohero']);}assert.deepEqual(Dex.species.get('hydrapple').abilities,{0:'Ripen',1:'Regenerator',H:'Hydra Heart'});assert.deepEqual(Dex.species.get('hydrapple').passives,['supersweetsyrup']);assert(!Dex.getAbilityEffects('supersweetsyrup').has('stickyhold'));assert(!Dex.getAbilityDisplayComponents('supersweetsyrup').includes('stickyhold'));assert(!/Embargo|Sticky Hold/i.test(Dex.abilities.get('supersweetsyrup').desc));assert(!/heals|Friend Guard/.test(Dex.abilities.get('zerotohero').shortDesc));});});

describe('Tyranitar exact component metadata',()=>{it('separates base composites from Mega matchup',()=>{for(const[id,expected]of [['mountainbreaker',['mountainbreaker']],['dreadpresence',['unnerve']]])for(const part of expected)assert(Dex.getAbilityEffects(id).has(part),id+' '+part);assert(!Dex.getAbilityEffects('mountainbreaker').has('eartheater'));assert(Dex.getAbilityEffects('dreadpresence').has('darkaura'));assert(!Dex.getAbilityEffects('sandsovereign').has('mountainbreaker'));assert(!Dex.getAbilityEffects('sandsovereign').has('eartheater'));});});
