'use strict';
const assert = require('node:assert/strict');
const fs = require('fs');
require('./battle.test');
const sprite = new Function('$', 'window', fs.readFileSync('play.pokemonshowdown.com/js/battle-animations.js', 'utf8') +
	'\nreturn PokemonSprite;')({easing: {}}, {});
const dex = require('./helpers/isolated-dex.cjs')().Dex;

describe('Partner Pressure previews and badges', () => {
	it('shows the new recovery and passive choices', () => {
		assert.match(dex.abilities.get('gulpmissile').desc, /heal 1\/8 max HP once per turn/);
		assert.match(dex.abilities.get('splintershell').desc, /Rapid Spin hits Ghost types and heals 1\/6/);
		assert.equal(dex.species.get('wobbuffet').passives[0], 'shadowtag');
		assert.equal(dex.species.get('wobbuffet').abilities[1], 'Counterbalance');
		assert.equal(dex.species.get('shuckle').passives[0], 'sturdy');
		assert(dex.getAbilityEffects('berrycask').has('gluttony'));
	});
	it('shows the correct Witch Moon for each Dusk Stone origin and Rising Star from a passive', () => {
		for (const species of ['Mismagius', 'Mismagius-Aevian']) {
			const move = dex.getMegaMovePreview('Moonblast', {species, item: 'Dusk Stone'}).move;
			assert.equal(move.id, 'witchmoon');
			assert.equal(move.type, species === 'Mismagius' ? 'Fairy' : 'Grass');
		}
		assert.equal(dex.getMegaMovePreview('Moonblast', {species: 'Mismagius-Aevian', item: 'Leaf Stone'}), null);
		assert.equal(dex.getMegaMovePreview('Dazzling Gleam', {species: 'Oricorio', ability: 'Dancer'}).move.id, 'risingstar');
	});
	it('previews passive Bug Buzz and the selected Scorpion path', () => {
		for (const ability of ['Recharge Relay', 'Speed Boost', 'Analytic']) {
			const preview = dex.getMegaMovePreview('Bug Buzz', {species: 'Vikavolt', ability});
			assert.equal(preview.move.name, 'Resonance Cannon');
			assert.equal(preview.move.basePower, 105);
			assert(preview.move.flags.sound);
		}
		for (const id of ['scolipedemega', 'scolipedemegaazzy']) {
			const form = dex.species.get(id);
			assert.equal(dex.getFormAbility(form, 'Speed Boost'), 'Venom Bastion');
			assert.equal(dex.getFormAbility(form, 'Barbed Charge'), 'Venom Bastion');
			assert.equal(dex.getFormAbility(form, 'Crimson Scorpion'), 'Crimson Bastion');
			assert(!dex.getStanceMoveRoute(id, 'Venom Bastion'));
			assert.equal(dex.getStanceMoveRoute(id, 'Crimson Bastion').move, 'hellssnipe');
		}
	});
	it('shows the revised support kits and the Unova Zen Mode category', () => {
		assert.deepEqual(Array.from(dex.species.get('charjabug').passives), ['powercell']);
		assert.equal(dex.species.get('vikavolt').abilities.H, 'Analytic');
		assert.equal(dex.species.get('darmanitangalar').abilities[1], 'Ice Body');
		assert.match(dex.abilities.get('hovercannon').desc, /Bug and Electric/);
		assert.match(dex.abilities.get('emptylibrary').desc, /your ally or solo user/);
		assert.match(dex.abilities.get('tomeofavarice').desc, /once per entry/);
		for (const [species, ability, move, category] of [
			['Darmanitan', 'Zen Mode', 'psychic', 'Physical'],
			['Darmanitan-Zen', 'Zen Mode', 'firepunch', 'Special'],
			['Darmanitan', 'Sheer Force', 'psychic', 'Special'],
			['Darmanitan-Galar', 'Zen Mode', 'fireblast', 'Special'],
		]) {
			assert.equal(dex.getTeambuilderMoveCategory(dex.moves.get(move), {species, ability}), category);
		}
	});

	it('shows the shared clock and both signature moves', () => {
		for (const [id, text] of [['clockone', '1/3'], ['clocktwo', '2/3'], ['clockready', 'Ready'], ['clockstopped', 'Stopped']]) {
			const tag = sprite.getEffectTag(id, {volatiles: {[id]: [id]}});
			assert(tag.includes(text) && tag.includes('◷'), tag);
		}
		assert.equal(dex.species.get('Dusknoir').abilities.H, 'The World');
		assert.equal(dex.moves.get('starbarrage').type, 'Bug');
		assert.equal(dex.moves.get('roadroller').type, 'Ghost');
		assert.equal(dex.moves.get('roadroller').basePower, 100);
	});
	it('combines overlapping meters without losing either tooltip or changing single badges', () => {
		const book = sprite.getEffectTag('borrowedvoices', {volatiles: {
			borrowedvoices: ['borrowedvoices', {role: 'patchworkheart', pages: '2'}],
		}});
		const curses = sprite.getEffectTag('technique', {volatiles: {
			technique: ['technique', {kind: 'curses', count: '1', cap: '4'}],
		}});
		assert.equal(sprite.combineMeters([book]), book);
		const combined = sprite.combineMeters([book, curses]);
		assert.equal(combined.match(/<button/g).length, 1);
		assert.match(combined, /data-lines="[^"]*Borrowed Voices[^"]*Curses/);
		assert.match(combined, /▤ 2\/3 · [^<]+ 1\/4<\/button>/);
	});

	it('uses one technique badge, restores replay state and explains the charged moves', () => {
		const b = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|switch|p1a: Dusknoir|Dusknoir-Mega, L100|100/100',
			'|switch|p2a: Mew|Mew, L100|100/100',
			'|-start|p1a: Dusknoir|Technique|[silent]|[kind] curses|[count] 1|[cap] 4',
			'|-start|p1a: Dusknoir|Technique|[silent]|[kind] curses|[count] 3|[cap] 4',
		]});
		try {
			const p = b.p1.active[0];
			const tag = () => sprite.getEffectTag('technique', p);
			assert.equal(tag().match(/<button/g).length, 1);
			const data = p.volatiles.technique[1];
			assert.match(tag(), /Curses 3\/4.*15%/);
			data.paired = '1';
			assert.match(tag(), /At 2 or more, take 15% less.*Limitless charges and shields add 1 curse/);
			assert.doesNotMatch(dex.abilities.get('cursedcollection').desc, /shared healing/);
			assert.doesNotMatch(dex.abilities.get('cursedcollection').desc, /first curse in each cycle/i);
			data.count = '4';
			assert.match(tag(), /Uzumaki.*145 BP/);
			assert.doesNotMatch(tag(), /Night Parade/);
			data.joint = '1';
			assert.match(tag(), /Unbound.*165 BP.*drains 25%.*restores Infinity/);
			Object.assign(data, {kind: 'infinity', shield: '1'});
			assert.match(tag(), /Hollow Purple.*1.75.*∞/);
			assert.equal(sprite.getEffectTag('infinityready', p), '');
			for (const [id, bp] of Object.entries({maximumuzumaki: 145, unbounduzumaki: 165})) {
				assert.equal(dex.moves.get(id).basePower, bp);
				assert(dex.moves.get(id).flags.adaptivecategory);
			}
		} finally { b.destroy(); }
	});
	it('keeps Wonder Guard separate from the selected ability on Shedinja', () => {
		const b = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|switch|p1a: Shedinja|Shedinja, L100|1/1',
			'|switch|p2a: Mew|Mew, L100|100/100', '|-immune|p1a: Shedinja|[from] ability: Wonder Guard',
		]});
		try {
			const p = b.p1.active[0];
			assert(!p.ability);
			p.rememberAbility('Husk Echo');
			b.activateAbility(p, 'Wonder Guard');
			assert.equal(p.ability, 'Husk Echo');
		} finally { b.destroy(); }
	});
	it('updates one Court badge with live bonuses, Loyalty and role-specific Purge', () => {
		const b = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|switch|p1a: Thievul|Thievul, L100|100/100',
			'|switch|p2a: Mew|Mew, L100|100/100',
			'|-start|p1a: Thievul|Colourless Court|[silent]|[points] 1|[role] king|[live] king,ice',
			'|-start|p1a: Thievul|Colourless Court|[silent]|[points] 2|[role] king|[live] king,ice,shadow,attendant',
		]});
		try {
			const p = b.p1.active[0];
			const tag = () => sprite.getEffectTag('colourlesscourt', p);
			assert.equal(tag().match(/<button/g).length, 1);
			assert.match(tag(), /Loyalty 2\/4.*reduces damage by 15%.*status and hail.*1\/16.*Prankster/);
			const state = p.volatiles.colourlesscourt[1];
			Object.assign(state, {role: 'captive', mercy: '70', final: '1', live: 'captive,shadow'});
			assert.match(tag(), /Final Mercy \+70%.*ignores defensive boosts/);
			assert.equal(tag().match(/<button/g).length, 1);
			delete state.mercy;
			delete state.final;
			Object.assign(state, {live: 'azure,shadow', role: 'shadow', relay: '1'});
			assert.match(tag(), /Split Second.*priority.*Shadow Passage/);
			Object.assign(state, {live: 'azure,shadow,king', role: 'azure'});
			assert.match(tag(), /Loyalty 2\/4.*priority.*Azure Sever/);
			assert.equal(tag().match(/<button/g).length, 1);
			state.live = 'king,ice,shadow,attendant';
			delete state.relay;
			for (const [role, description] of Object.entries({
				king: /clear its positive/, ice: /inflict frostbite/, azure: /ignore screens/, shadow: /disable/, attendant: /1\/4/,
			})) {
				Object.assign(state, {points: '4', role});
				assert.match(tag(), /Purge ready/);
				assert.match(tag(), description);
			}
			assert.match(tag(), /25% power/);
			assert.doesNotMatch(tag(), /Masayume|Murasame/);
			for (const id of ['shadowclone', 'courtmark', 'colourlessend']) assert.match(sprite.getEffectTag(id, p), /data-help/);
		} finally { b.destroy(); }
	});
	it('updates one Fallen Smile badge through buildup, expiry and Last Smile', () => {
		const battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|switch|p1a: Houndoom|Houndoom, L100|100/100',
			'|switch|p2a: Mew|Mew, L100|100/100',
			'|-start|p1a: Houndoom|Fallen Smile|[silent]|[count] 2|[role] pride|[full] 1',
			'|-start|p1a: Houndoom|Fallen Smile|[silent]|[count] 3|[role] pride|[full] 1|[wishused] 0',
		]});
		try {
			const p = battle.p1.active[0];
			const tag = () => sprite.getEffectTag('fallensmile', p);
			assert.equal(tag().match(/<button/g).length, 1);
			assert.match(tag(), /First hit per member.*same foe this turn or next.*loss adds 2/);
			assert.match(tag(), /Obsession 3\/4.*All six roles.*5 turns/);
			const state = p.volatiles.fallensmile[1];
			for (const count of ['2', '3']) {
				Object.assign(state, {count, guard: '0'});
				assert.match(tag(), /Next .*defensive|Next .*defenses|Next .*Ignite/);
				assert.doesNotMatch(tag(), /drain/i);
			}
			assert.doesNotMatch(dex.abilities.get('worldinashes').desc, /4: drain/i);
			Object.assign(state, {turns: '4', count: '4', spent: '1', guard: '0', roles: 'pride,tamer'});
			assert.match(tag(), /Great Fire · 4.*30% burn chance.*All foes Hunted/);
			assert.match(tag(), /1\/16 each turn/);
			assert.doesNotMatch(tag(), /Ignore their defensive boosts|Burned foes lose 1\/8/);
			assert.doesNotMatch(tag(), /1 HP|crit stage|drain/i);
			Object.assign(state, {turns: '0', count: '1', wishused: '1'});
			assert.match(tag(), /Fire spent.*Last Wish spent/);
			assert.doesNotMatch(tag(), /Rebuild|Next —/);
			Object.assign(state, {turns: '2', rekindle: '3', last: '1'});
			assert.match(tag(), /Great Fire · 2.*Last Smile/);
			state.turns = '0';
			assert.match(tag(), /Last Smile triggered/);
			state.last = '0';
			Object.assign(state, {full: '0', spent: '0', count: '2'});
			assert.match(tag(), /Smile Guard.*requires all six different roles/);
			assert.doesNotMatch(tag(), /Next —|Obsession/);
			state.critwish = '1';
			assert.match(tag(), /Last Wish.*critical hit/);
			state.critwish = '0';
			state.powerwish = '1';
			assert.match(tag(), /Last Wish.*30% more damage/);
		} finally {
			battle.destroy();
		}
	});
	it('shows one shared book with the stored attack and only the active inherited perks', () => {
		const battle = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|switch|p1a: Mimikyu|Mimikyu, L100|100/100',
			'|switch|p2a: Mew|Mew, L100|100/100',
			'|-start|p1a: Mimikyu|Borrowed Voices|[silent]|[role] patchworkheart|[pages] 1|[echoes] hp',
			'|-start|p1a: Mimikyu|Borrowed Voices|[silent]|[role] patchworkheart|[pages] 3|[echoes] hp,spe|[stored] watergun|[alone] patchworkheart',
		]});
		try {
			const p = battle.p1.active[0];
			const tag = sprite.getEffectTag('borrowedvoices', p);
			assert.equal(tag.match(/<button/g).length, 1);
			assert.match(tag, /pressure-ready.*Last companion.*Water Gun/);
			assert.doesNotMatch(tag, /physical damage/);
			const scorpion = {volatiles: {borrowedvoices: ['borrowedvoices', {role: 'crimsonscorpion', quick: '1', pages: '3'}]}};
			const shot = sprite.getEffectTag('borrowedvoices', scorpion);
			assert.match(shot, /heals you by 1\/8 HP.*five times.*\+1 Ready/);
			assert.doesNotMatch(shot, /Heal Heart|35 BP|heal both/);
		} finally {
			battle.destroy();
		}
	});
	it('explains empty and partial books and clears priority when spent', () => {
		const state = {role: 'crimsonscorpion', pages: '0', quick: '0'};
		const tag = () => sprite.getEffectTag('borrowedvoices', {volatiles: {borrowedvoices: ['borrowedvoices', state]}});
		assert.match(tag(), /0\/3.*Each faint adds a page.*Record an attack/);
		assert.match(tag(), /Scorpion guard.*25%/);
		state.opened = '1';
		assert.doesNotMatch(tag(), /Scorpion guard/);
		assert.match(tag(), /Repeats deal 20% less/);
		state.pages = '2';
		state.quick = '1';
		assert.match(tag(), /10% less.*Only the strongest.*\+1 2\/3/);
		state.quick = '0';
		assert.doesNotMatch(tag(), /\+1|priority|five times/);
	});
	it('updates health without naming a disguised Heart in legacy replay healing lines', () => {
		const b = new Battle({debug: true, log: ['|init|battle', '|gen|9', '|switch|p1a: Shaula|Gliscor|220/251',
			'|switch|p2a: Galvantula|Galvantula|100/100']});
		try {
			const p = b.p1.active[0];
			b.runMinor(['-start', 'p1a: Shaula', 'Borrowed Voices'], {role: 'patchworkheart', pages: '3', silent: '.'});
			assert.equal(sprite.getEffectTag('borrowedvoices', p), '');
			const logs = [];
			b.log = args => logs.push(args);
			b.runMinor(['-heal', 'p1a: Shaula', '251/251'], {from: 'ability: Patchwork Heart'});
			assert.equal(p.hp, 251);
			assert.notEqual(p.ability, 'Patchwork Heart');
			assert.equal(logs.length, 0);
		} finally {
			b.destroy();
		}
	});
	it('keeps move and borrowed ability without obsolete stat memories', () => {
		const state = {role: 'patchworkheart', pages: '0', stored: 'dragonhammer', origin: 'machamp',
			echoes: 'spa,atk,hp', talent: 'swarm', until: '11'};
		const tag = sprite.getEffectTag('borrowedvoices', {side: {battle: {gameType: 'doubles'}},
			volatiles: {borrowedvoices: ['borrowedvoices', state]}});
		assert.match(tag, /data-tooltip="voices".*Pages 0\/3.*Dragon Hammer from Machamp.*Swarm through turn 11/);
		assert.doesNotMatch(tag, /Memories kept|physical damage|special damage/);
		assert.match(tag, /second partner gets \+1 crit stage/);
		assert.doesNotMatch(tag, /pressure-ready/);
	});
	it('keeps both Mimic conversions and shows the three-hit alternative for Pin Missile', () => {
		for (const species of ['Mimikyu', 'Silvally', 'Zoroark-Hisui']) {
			assert.equal(dex.getMegaMovePreview('Mimic', {species, ability: 'Patchwork Heart'})?.move.id, 'stolenidentity');
		}
		assert.equal(dex.getMegaMovePreview('Mimic', {species: 'Mimikyu', ability: 'Unconditional Love'})?.move.id, 'purelove');
		for (const species of ['Drapion', 'Drapion-Rejuv']) {
			assert.equal(dex.getMegaMovePreview('Pin Missile', {species, ability: 'Aevian Toxin'})?.move.id, 'hellssnipe');
		}
		for (const species of ['Gliscor', 'Drapion']) {
			const shot = dex.getMegaMovePreview('Pin Missile', {species, ability: 'Crimson Scorpion'})?.move;
			assert.equal(shot.id, 'hellssnipe');
			assert.equal(shot.multihit, 3);
			assert.equal(shot.basePower, 30);
		}
	});
	it('combines guard, knowledge and progression into one accessible family meter', () => {
		const mon = {ability: 'Tome of Avarice', getSpecies: () => ({id: 'sableyemega'}),
			volatiles: {paradiseguard: [], revisiontoll: []}};
		for (const [i, key] of ['revisionone', 'revisiontwo', 'revisionthree', 'revisionfour', 'perfectoutcome'].entries()) {
			mon.volatiles[key] = [];
			const tag = Object.keys(mon.volatiles).map(id => sprite.getEffectTag(id, mon)).join('');
			assert.equal(tag.match(/<button/g).length, 1);
			assert(tag.includes(i === 4 ? 'Perfect Outcome' : (i + 1) + '/5'));
			assert.match(tag, /PP\+1/);
			assert.match(tag, /Does not stack with Pressure/);
			assert.match(tag, /Guarded.*20%.*drains 2 PP/);
			assert.doesNotMatch(tag, /Heal 1\/16 each turn|30% power|heals 1\/4 HP/);
			if (i >= 2) assert.match(tag, /block opposing stat drops/);
			assert.match(tag, /25% power.*heal ¼.*Keep two Revisions/);
			if (i === 3) assert.match(tag, /Greed Gospel/);
			if (i === 4) assert.match(tag, /pressure-ready.*survive a lethal hit.*Steal the target/);
			delete mon.volatiles[key];
		}
		const library = sprite.getEffectTag('perfectoutcome', {
			ability: 'Magic Guard', getSpecies: () => dex.species.get('gothorita'),
		});
		assert.match(library, /Lucky Chant/);
		for (const ability of ['Empty Library', 'Alchemist Sight']) {
			const help = sprite.getEffectTag('perfectoutcome', {ability});
			assert.match(help, /Lucky Chant/);
			assert.match(help, /Active members heal ¼/);
			assert.doesNotMatch(help, /1\/4 HP/);
			assert.match(help, /block opposing stat drops.*25% power/);
			assert.match(dex.abilities.get(ability).desc, /Hollow Paradise/);
		}
		assert.doesNotMatch(dex.abilities.get('hollowhero').desc, /recover 1\/8 HP/);
		assert.match(sprite.getEffectTag('revisionone', {ability: 'Hollow Hero'}), /fallen member adds one/);
		assert.doesNotMatch(sprite.getEffectTag('perfectoutcome', {ability: 'Broken Sanctuary'}), /Safeguard/);
		assert.match(sprite.getEffectTag('perfectoutcome', {ability: "Witch's Counsel"}), /Safeguard/);
		const shield = {ability: 'Broken Sanctuary', volatiles: {sanctuaryguard: [], paradiseguard: [], perfectoutcome: []}};
		const tag = Object.keys(shield.volatiles).map(id => sprite.getEffectTag(id, shield)).join('');
		assert.equal(tag.match(/<button/g).length, 1);
		assert.match(tag, /Guarded.*25% less.*heal ¼.*Mist/);
		assert.doesNotMatch(tag, /20% less|heals 1\/8 HP/);
		assert.match(sprite.getEffectTag('sanctuaryguard', {volatiles: {sanctuaryguard: []}}), /25% less/);
		assert.match(sprite.getEffectTag('blessing1'), /boosted foe/);
		assert.match(sprite.getEffectTag('blessing1'), /Start with 1 blessing/);
		assert.match(sprite.getEffectTag('verdictready'), /25% guard/);
		assert.match(sprite.getEffectTag('verdictready'), /3 more blessings/);
		assert.match(sprite.getEffectTag('heroanswer'), /30% more power/);
		const counter = {ability: 'Hollow Hero', volatiles: {heroanswer: [], heropriority: [], revisionone: []}};
		const counterTag = Object.keys(counter.volatiles).map(id => sprite.getEffectTag(id, counter)).join('');
		assert.equal(counterTag.match(/<button/g).length, 1);
		assert.match(counterTag, /Priority \+1.*30% more power/);
		assert.match(dex.abilities.get('brokensanctuary').desc, /20% less physical damage/);
		assert.match(sprite.getEffectTag('thegreatfire'), /persists through switches/);
	});
	it('uses a single form-specific meter for Mega Houndoom and Mega Weavile', () => {
		const tag = (id, species) => sprite.getEffectTag(id, {getSpecies: () => ({id: species})});
		for (const key of ['hellfire', 'coldsnap']) {
			assert(!sprite.statusTable[key + 'ready'] && !sprite.statusTable[key + 'charge']);
		}
		for (const ability of ['Hellfire Eclipse', 'Frost Stalker']) {
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 2}),
				ability === 'Frost Stalker' ? 'Frenzy ready' : 'Obsession 2/3');
			assert.doesNotMatch(dex.abilities.get(ability).desc, /Cold Snap|Hellfire Pressure/);
		}
		assert.match(dex.abilities.get('Frost Stalker').desc, /extra hit blocks healing for 3 turns/);
		assert.match(dex.abilities.get('Hellfire Eclipse').desc, /extra Obsession/);
		assert.match(tag('hunted', 'persianalola'), /15% damage next turn.*switch ends/);
		assert.doesNotMatch(tag('frenzycharge', 'weavilemega'), /40%/);
		assert.match(tag('frenzyready', 'weavilemega'), /blocks healing for 3 turns/);
		assert.doesNotMatch(tag('frenzyready', 'weavile'), /blocks healing/);
		assert.match(tag('obsessionguard', 'houndoomvoidmega'), /sun or New World/);
		assert.doesNotMatch(tag('obsessionguard', 'houndoommega'), /New World/);
		assert.match(tag('thegreatfire', 'houndoommega'), /already burned/);
		assert.doesNotMatch(tag('thegreatfire', 'chandeluremega'), /already burned/);
	});
	it('shows Oil Delivery as one accessible icon without a charge counter', () => {
		const tag = sprite.getEffectTag('oildelivery');
		assert.match(tag, /data-label="Oil Delivery"/);
		assert.match(tag, /data-help="[^"]*25%[^"]*1\/8/);
		assert.match(tag, /aria-label="Oil Delivery/);
		assert.equal(tag.replace(/<[^>]+>/g, '').trim(), '◈');
	});
	it('keeps the Archbishop abilities in their intended slots and nested composites', () => {
		assert.deepEqual([...dex.species.get('hypno').passives], ['memoryfeast']);
		assert.equal(dex.species.get('swalot').abilities[1], 'Memory Feast');
		assert.equal(dex.species.get('salazzle').abilities.H, 'Mutable Flesh');
		assert.equal(dex.species.get('hatterene').abilities.H, 'Mourning Mist');
		assert.equal(dex.species.get('hypno').abilities.S, "Witch's Counsel");
		for (const name of ['swalot', 'salazzle', 'hatterene']) assert(!dex.species.get(name).abilities.S);
		assert.equal(dex.species.get('hatterene').abilities[1], 'Silent Reprisal');
		assert(dex.getAbilityEffects('bewitchingmajesty').has('queenlymajesty'));
		for (const name of ['mourningmist', 'bewitchingmajesty']) {
			assert.match(dex.abilities.get(name).desc, /Misty Aura/);
		}
		assert(!dex.getAbilityEffects('mourningmist').has('misalignedstars'));
		assert(!dex.getAbilityEffects('mourningmist').has('sharedanguish'));
		assert(dex.getAbilityEffects('bewitchingmajesty').has('mourningmist'));
		assert(dex.getAbilityEffects('bewitchingmajesty').has('silentreprisal'));
		for (const name of ['silentreprisal', 'bewitchingmajesty']) {
			assert(dex.getAbilityEffects(name).has('misalignedstars'));
			assert(dex.getAbilityEffects(name).has('sharedanguish'));
			assert(!dex.getAbilityEffects(name).has('soundproof'));
		}
		for (const name of ['corrosiveburn', 'royalscales']) {
			assert(dex.getAbilityEffects(name).has('mutableflesh'));
			assert.match(dex.abilities.get(name).desc, /Mutable Flesh/);
		}
		assert.match(dex.abilities.get('corrosiveburn').desc, /Fever Pressure/);
	});
	it('publishes Razor Plume and the updated roster choices with their full effects', () => {
		assert.match(dex.abilities.get('mutableflesh').desc, /1\/4.*half damage/);
		assert.equal(dex.species.get('zoroark').abilities.H, 'Shadow Retainer');
		assert.match(dex.abilities.get('goldentalons').desc, /Razor Plume Pressure.*Spikes/);
		for (const [ability, users, effect] of [
			['Memory Feast', ['guzzlord'], /disable.*30%/i],
			['Shared Anguish', ['annihilape', 'wobbuffet'], /55%.*1\/6/],
			['Blackened Resolve', ['zoroark'], /Black Star/i],
		]) {
			for (const user of users) assert.equal(dex.species.get(user).abilities[{guzzlord: '0', annihilape: '0', wobbuffet: 'H', zoroark: '1'}[user]], ability);
			assert.match(dex.abilities.get(ability).desc, effect);
		}
	});
	it('shows both contract meters, their payoffs and the two Mega components', () => {
		for (const [id, title] of [
			['iceaegis', 'Ice Aegis'], ['glaciationone', 'Glaciation 1/3'], ['glaciationtwo', 'Glaciation 2/3'],
			['beastoftheend', 'Beast of the End'], ['harmonytwo', 'Harmony 2/6'], ['harmonyfour', 'Harmony 4/6'],
			['rainbowsword', 'Rainbow Sword'],
		]) {
			const tag = sprite.getEffectTag(id);
			assert(tag.includes(title));
			if (id.startsWith('glaciation')) assert.match(tag, /summons hail for 5 turns/);
			assert.match(tag, /data-help="[^"]+"/);
		}
		for (const ability of ['spiritknight', 'argentdevotion']) {
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 2}), 'Harmony 4/6');
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 3}), 'Rainbow Sword ready');
			assert(dex.getAbilityEffects(ability).has('innerfocus'));
			assert(dex.abilities.get(ability).desc.includes('Rainbow Sword'));
		}
		for (const ability of ['auroradomain', 'frozenpromise']) {
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 2}), 'Glaciation 2/3');
			assert.match(dex.abilities.get(ability).desc, /Puck summons five turns of hail/);
			assert.match(dex.abilities.get(ability).desc, /Fainting before awakening instead summons hail/);
		}
		assert(dex.getAbilityEffects('argentdevotion').has('spiritknight'));
		assert(dex.getAbilityEffects('auroradomain').has('frozenpromise'));
		for (const id of ['ceruledge', 'leavanny', 'doublade']) assert.equal(dex.species.get(id).abilities[id === 'doublade' ? '1' : id === 'ceruledge' ? 'E' : '0'], 'Spirit Knight');
		for (const id of ['ninetalesalola', 'aurorus', 'frosmoth']) {
			assert.equal(dex.species.get(id).abilities.S, 'Frozen Promise');
		}
		assert.equal(dex.species.get('froslass').abilities.H, 'Cursed Collection');
		assert.equal(dex.species.get('froslass').abilities[1], 'Frozen Promise');
	});
	it('explains Holy Cow in battle and shows the banked Sanctuary meter', () => {
		assert.match(sprite.getEffectTag('sanctuarycharge'), /Sanctuary 1\/2.*Ready Holy Field/);
		assert.match(sprite.getEffectTag('sanctuaryready'), /Sanctuary ready.*Holy Field for 5 turns/);
		assert.match(dex.getBankedPressureLabel({ability: 'Holy Cow', bankedPressure: 1}), /Sanctuary 1\/2/);
	});
	it('explains Counter Battery and shows the two granted effects together', () => {
		assert.match(dex.abilities.get('heavyartillery').desc, /Counter Battery: Once per entry/);
		assert.match(sprite.getEffectTag('artilleryreload'), /Counter Battery/);
		assert.match(sprite.getEffectTag('fulloutput'), /Full Output/);
	});
	for (const [ability, weather] of [['Imperial Ascendant', 'Hail'], ['Imperial Eternal', 'RainDance']]) {
		it(ability + ' shows an exact three-turn weather timer', () => {
			const battle = new Battle({debug: true, log: ['|gen|9', '|switch|p1a: Empoleon|Empoleon|100/100',
				'|switch|p2a: Mew|Mew|100/100',
				'|-weather|' + weather + '|[from] ability: ' + ability + '|[of] p1a: Empoleon|[turns] 3']});
			try {
				battle.seekTurn(Infinity);
				assert.equal(battle.weatherTimeLeft, 3);
				assert.equal(battle.weatherMinTimeLeft, 3);
			} finally {
				battle.destroy();
			}
		});
	}
	for (const [species, ability, base, id, power] of [
		['Drapion', 'Crushing Venom', 'Crunch', 'visecrunch', 90],
		['Machamp', 'No Guard', 'Chi Strike', 'fourfoldchi', 90],
		['Electivire', 'Dynamo Heart', 'Thunder Punch', 'voltagefist', 80],
		['Wigglytuff', 'Perfect Idol', 'Alluring Voice', 'starlitlie', 90],
		['Altaria', 'Perfect Idol', 'Alluring Voice', 'starlitlie', 90],
		...['Primarina', 'Meowstic-F', 'Indeedee-F', 'Bellossom', 'Oricorio', 'Oricorio-Pom-Pom', "Oricorio-Pa'u", 'Oricorio-Sensu']
			.map(species => [species, "Idol's Legacy", 'Dazzling Gleam', 'risingstar', 85]),
		...['Slowking', 'Meowstic', 'Indeedee', 'Inteleon', 'Zoroark']
			.map(species => [species, 'Blackened Resolve', 'Psychic', 'deadreckoning', 90]),
		['Spidops', 'Endless Pursuit', 'Counter', 'returntozero', 0],
		['Spidops', 'Shadow Retainer', 'U-turn', 'shadowpassage', 80],
		['Pyukumuku', 'Endless Pursuit', 'Counter', 'returntozero', 0],
		['Rapidash-Galar', 'False Memories', 'Heal Pulse', 'mercysdebt', 0],
		['Lunatone', 'Predestined End', 'Future Sight', 'writtenfate', 120],
		['Swoobat', 'Predestined End', 'Future Sight', 'writtenfate', 120],
		['Raticate', 'Witchbeast Tamer', 'Beat Up', 'witchbeastparade', 25],
		['Lurantis', 'Bloodstained Smile', 'Night Slash', 'crimsoncarve', 85],
		['Kricketune', 'Bloodstained Smile', 'Night Slash', 'crimsoncarve', 85],
		['Farfetchd', 'Azure Flash', 'Night Slash', 'azuresever', 85],
		['Honchkrow', 'Final Cut', 'Dark Pulse', 'curtainfall', 90],
		['Mightyena', 'Final Cut', 'Dark Pulse', 'curtainfall', 90],
		['Electivire', 'Thunder God', 'Thunder Punch', 'lightningrend', 85],
		['Magmortar', 'Furnace Heart', 'Flamethrower', 'furnacejet', 80],
		['Nidoking', 'Royal Onslaught', 'Poison Jab', 'crownjab', 95],
		['Nidoqueen', 'Royal Aegis', 'Earth Power', 'crownquake', 100],
		['Goodra', 'Gentle Embrace', 'Dragon Pulse', 'shelterpulse', 100],
		['Goodra-Hisui', 'Shellbound Fury', 'Flash Cannon', 'shellcannon', 100],
		['Kingdra', 'Abyss Sniper', 'Snipe Shot', 'abyssshot', 95],
		['Excadrill-Mega', 'Deep Bore', 'Drill Run', 'clawdrill', 95],
		['Salazzle-Mega', 'Corrosive Burn', 'Venoshock', 'venomflash', 80],
	]) {
		it(species + ' shows ' + id + ' with ' + ability, () => {
			const preview = dex.getMegaMovePreviews(base, {species, ability})[0];
			assert.equal(preview.move.id, id);
			assert.equal(preview.move.basePower, power);
			assert.equal(dex.signatureFieldBases[id], dex.moves.get(base).id);
			if (species === 'Machamp') {
				assert.equal(dex.getStanceMoveRoute(species, 'Grit and Glory').move, id);
			} else if (species.startsWith('Oricorio')) {
				assert.equal(dex.getStanceMoveRoute(species, 'Dance of Dawn').move, id);
			} else if (!species.includes('Mega')) {
				assert(!dex.getStanceMoveRoute(species, 'No Ability'));
			}
		});
	}
	for (const [ability, title] of [
		['Dawn Herald', 'Daybreak'],
		['Sun Sovereign', 'Suncrest'],
		['Bombardment', 'Breach'],
		['Virulence', 'Wild Bloom'],
		['Imperial Ascendant', 'Ice Crown'],
		['Imperial Eternal', 'Tide Crown'],
		['deepbore', 'Bedrock'],
		['corrosiveburn', 'Fever'],
		['crushingvenom', 'Pincer'],
		['perfectform', 'Kiai'],
		['dynamoheart', 'Dynamo'],
		['furnaceheart', 'Furnace'],
		['patriarchswrath', 'Siege'],
		['matriarchsvigil', 'Regency'],
		['Golden Talons', 'Razor Plume'],
		['gentleembrace', 'Dewdrop'],
		['shellboundfury', 'Shellguard'],
		['abysssniper', 'Deadeye'],
	]) {
		it(title + ' has a payoff at each stage and a named bench indicator', () => {
			const key = title.toLowerCase().replace(/ /g, '');
			const half = sprite.getEffectTag(key + 'charge');
			assert(half.includes(title + ' 1/2'));
			assert.match(half, /data-next="[^"]+"/);
			const help = half.match(/data-help="([^"]+)"/)[1];
			assert(sprite.getEffectTag(key + 'ready').includes(help));
			assert.equal(dex.getBankedPressureLabel({ability, bankedPressure: 2}), title + ' ready');
			assert(dex.abilities.get(ability).desc.includes(title + ' Pressure'));
		});
	}
	for (const [key, retained, removed] of [
		['daybreak', /restores sun/i, /rival weather|fills both/i],
		['razorplume', /Spikes/, /recover|heal/i],
		['suncrest', /Stealth Rock/, /Light Screen/],
		['breach', /Aurora Veil/, /Sp. Def/],
		['wildbloom', /Poison one/, /attacking stat/],
		['bedrock', /Reflect/, /Speed/],
		['fever', /1\/8 HP/, /1\/6 HP/],
		['pincer', /Defense and Speed/, /heal|U-turn/i],
	]) {
		it(key + ' previews the current payoff on both badges', () => {
			for (const suffix of ['charge', 'ready']) {
				const badge = sprite.getEffectTag(key + suffix);
				assert.match(badge, retained);
				assert.doesNotMatch(badge, removed);
			}
		});
	}
	it('uses a single non-stacking crit badge for G-Max Machamp', () => {
		assert.match(sprite.chiStrikeBadge(1), /do not stack/);
		assert.match(sprite.chiStrikeBadge(1, 8), /Caps at \+3/);
		assert(!dex.getBankedPressureLabel({ability: 'titansknuckles', bankedPressure: 2}));
		assert.doesNotMatch(dex.abilities.get('titansknuckles').desc, /Titan Chi|heal/i);
		assert.match(dex.moves.get('gmaxchistrike').shortDesc, /non-stacking|does not stack/i);
	});
	it('retains stacked crit stages from older replays and clears them on switching', () => {
		const battle = new Battle({debug: true, log: ['|gen|9', '|switch|p1a: Mew|Mew|100/100',
			'|switch|p2a: Mew|Mew|100/100']});
		try {
			battle.seekTurn(Infinity);
			const mon = battle.getPokemon('p1a: Mew');
			for (const level of [1, 2, 3, 3]) {
				battle.runMinor(['-start', 'p1a: Mew', 'move: G-Max Chi Strike'], {});
				assert.equal(mon.volatiles.gmaxchistrike[1], level);
				assert(sprite.chiStrikeBadge(level).includes('Crit +' + level));
			}
			mon.clearVolatile();
			assert(!mon.volatiles.gmaxchistrike);
		} finally {
			battle.destroy();
		}
	});
});

describe('Hollow Purple attack buttons', () => {
	const source = fs.readFileSync('play.pokemonshowdown.com/js/client-battle.js', 'utf8');
	const start = source.indexOf("var moveOrigin = '';");
	const end = source.indexOf("if (move.id === 'naturepower')", start);
	const marker = new Function('previewPokemon', 'move', 'moveData', 'currentlyDynamaxed',
		source.slice(start, end) + 'return moveOrigin;');
	it('shows the shared finisher on selectable attacks only', () => {
		const p = {volatiles: {technique: ['technique', {kind: 'infinity', joint: '1'}]}};
		const move = {category: 'Physical'};
		assert.match(marker(p, move, {}, false), /Hollow Purple/);
		assert.equal(marker(p, {category: 'Status'}, {}, false), '');
		assert.equal(marker(p, move, {disabled: true}, false), '');
		p.volatiles.technique[1].joint = '0';
		assert.equal(marker(p, move, {}, false), '');
	});
});
