'use strict';
const assert = require('assert').strict, fs = require('fs'), path = require('path');
require('./battle.test');
const { BattleAbilitySearch, teamFamilies } = new Function(fs.readFileSync(path.join(__dirname, '../play.pokemonshowdown.com/js/battle-dex-search.js'), 'utf8') + '\nreturn {BattleAbilitySearch, teamFamilies};')();
describe('Approved event, Relic Armor and Pulse client parity', () => {
    for (const [id, slot, ability] of [['bewear', 'S', 'multipulse'], ['primarina', 'S', 'aquabatics'], ['toxtricityaevian', 'S', 'feverpitch'], ['electivire', 'S', 'thunderraid'], ['torterra', 'S', 'desertsmark'], ['metagross', 'S', 'superumdmove'], ['duraludon', 'S', 'superumdmove'], ['lucario', 'S', 'galestrike'], ['dusclops', 'S', 'spectralscream'], ['chandelure', 'E', 'spectralscream'], ['mismagius', 'S', 'spectralscream'], ['araquanid', 'S', 'barbedweb'], ['walrein', 'S', 'coldtruth'], ['medicham', 'S', 'bunrakubeatdown'], ['meowsticf', 'S', 'bunrakubeatdown'], ['aerodactyl', 'S', 'matrixshot'], ['alakazam', 'S', 'pyrokinesis'], ['delphox', 'S', 'pyrokinesis'], ['seviper', 'S', 'venamskiss'], ['pidgeot', 'S', 'heavenlywing']])
        it(id + ' learns its migrated signature without a selectable event duplicate', () => {
            // Removed signature slots may now hold a separately approved event ability.
            const replacement = {chandelure: 'World in Ashes', seviper: 'Bloodstained Smile', electivire: 'Thunder God', mismagius: 'Rift Herald', alakazam: 'Aevian Discipline', delphox: 'Predestined End', meowsticf: 'Empty Library'}[id];
            assert.equal(Dex.species.get(id).abilities[({meowsticf: 'S', delphox: 'S', electivire: '1', chandelure: '1'})[id] || slot], replacement);
            const move = Dex.moves.get(ability);
            assert(move.exists, ability);
            assert(move.desc, ability);
            const learnsets = require('../play.pokemonshowdown.com/data/learnsets').BattleLearnsets;
            assert.deepEqual(learnsets[id].learnset[ability], ['9L1']);
            assert(!Dex.abilities.get(ability).exists);
            const rows = BattleAbilitySearch.prototype.getBaseResults.call({ dex: Dex, species: id, format: 'gen9nofieldsinglesgame' });
            assert.equal(rows.some(r => r[0] === 'ability' && r[1] === ability), false);
        });
    it('shows each non-Mega family option once in its assigned section', () => {
        const roles = new Set([...teamFamilies.values()].flatMap(family => family.roles.flat()));
        const promoted = {
            zoroark: {shadowretainer: 'H'},
            scyther: {azureflash: 'H'},
            crobat: {shadowretainer: 'H'},
            crobatalt: {shadowretainer: 'H'},
            toxicroak: {shadowretainer: '1'},
            toxicroakdeso: {shadowretainer: '1'},
            farfetchd: {hollowhero: '0', azureflash: '1'},
            sandslash: {brokensanctuary: 'H'},
            sandslashalt: {brokensanctuary: 'H'},
            sandslashreborn: {brokensanctuary: 'H'},
            sandslashalola: {frozendevotion: 'H'},
            thievul: {witchbeasttamer: '0', colourlessking: '1'},
            noctowl: {witchscounsel: 'H'},
            banette: {bloodstainedsmile: 'H'},
            wyrdeer: {limitless: 'H'},
            heatmor: {worldinashes: '1'},
            ninetalesalola: {frozendevotion: '1'},
            persian: {merchantofdeath: '0'},
            alakazam: {limitless: '0'},
            xatu: {predestinedend: '0'},
            espeon: {emptylibrary: '1'},
            slowkinggalar: {cursedcollection: '0'},
            mightyena: {colourlessking: 'H'},
            delcatty: {falsememories: 'H'},
            zangoose: {azureflash: '0'},
            bronzong: {limitless: '1'},
            spiritomb: {cursedcollection: '1'}, spiritombalt: {cursedcollection: '1'},
            drapion: {crimsonscorpion: '1'},
            weavile: {witchbeasttamer: 'H'},
            beheeyem: {predestinedend: '0'},
            chandelure: {cursedcollection: 'H', worldinashes: '1'},
            greninja: {shadowretainer: 'H'},
            gourgeist: {worldinashes: 'H'},
            spidops: {shadowretainer: '1'},
            alakazamalt: {limitless: '0'},
            mightyenagrim: {colourlessking: 'H'},
            mightyenadeso: {colourlessking: 'H'},
            gourgeistsmall: {worldinashes: 'H'},
            gourgeistlarge: {worldinashes: 'H'},
            gourgeistsuper: {worldinashes: 'H'},
            dusknoir: {cursedcollection: '0'}, dusknoiralt: {cursedcollection: '0'},
            furret: {loyalattendant: 'H'},
            ursaring: {brokensanctuary: '1'},
            grumpig: {emptylibrary: 'H'},
            claydol: {limitless: 'H'},
            trevenant: {cursedcollection: '1'},
            palossand: {cursedcollection: '1'},
            greedent: {merchantofdeath: 'H'},
            lokix: {shadowretainer: '1'},
            mimikyu: {patchworkheart: '0'},
            linoone: {merchantofdeath: '0'},
            shiftry: {merchantofdeath: '1'},
            gothitelle: {predestinedend: 'H'},
            skuntank: {loyalattendant: 'H'},
            delibird: {merchantofdeath: 'H'},
            mimikyubusted: {patchworkheart: '0'},
            shedinja: {shadowretainer: '0'},
            scolipede: {crimsonscorpion: '0'}, scolipedeazzy: {crimsonscorpion: '0'},
            kingambit: {colourlessking: 'H'},
            honchkrow: {finalcut: '0', colourlessking: 'H'},
            gardevoir: {lastcolour: '1'}, gardevoirvoid: {lastcolour: '1'}, florges: {lastcolour: '1'}, florgesreborn: {lastcolour: '1'},
            sylveon: {lastcolour: 'H'}, whimsicott: {lastcolour: 'H'},
            froslass: {frozenpromise: '1', cursedcollection: 'H'},
        };
        for (const id of Object.keys(BattlePokedex)) {
            const species = Dex.species.get(id);
            if (species.isMega) continue;
            // Aevian Toxin transforms the base set. Both views share the selectable event slot.
            const pair = Dex.getRegionalAbilityPair(species.name, Dex);
            if (pair && id !== toID(pair.base)) {
                const rows = name => BattleAbilitySearch.prototype.getBaseResults.call({dex: Dex, species: name, format: 'gen9nofieldsinglesgame'});
                assert.deepEqual(rows(id), rows(pair.base), id);
                continue;
            }
            const choices = Object.entries(species.abilities).filter(([, name]) => roles.has(toID(name)));
            if (!choices.length) continue;
            const rows = BattleAbilitySearch.prototype.getBaseResults.call({dex: Dex, species: id, format: 'gen9nofieldsinglesgame'});
            const events = rows.findIndex(r => r[0] === 'header' && r[1] === 'Special Event Abilities');
            const hasEvents = ['S', 'E', 'F', 'G'].some(slot => species.abilities[slot]);
            assert.equal(events > 0, hasEvents, id);
            for (const [slot, name] of choices) {
                const stardom = require('./fixtures/current-roster-approved.json').exactSlots[id];
                const star = ["Idol's Legacy", "Blackened Resolve"].includes(name) && stardom?.[slot] === name;
                const ordinary = star ? slot : promoted[id]?.[toID(name)];
                if (ordinary) assert.equal(slot, ordinary);
                else assert(['S', 'E', 'F', 'G'].includes(slot), id + '/' + name);
                const matches = row => row[0] === 'ability' && row[1] === toID(name);
                assert.equal(rows.filter(matches).length, 1, id + '/' + name);
                assert.equal(events >= 0 && rows.findIndex(matches) > events, !ordinary, id + '/' + name);
            }
        }
    });
    it('Witchbeast Tamer provides Unnerve without Pressure, including on Frost Stalker', () => {
        for (const id of ['witchbeasttamer', 'froststalker']) {
            assert(Dex.getAbilityEffects(id).has('unnerve'));
            assert(!Dex.getAbilityEffects(id).has('pressure'));
            assert.doesNotMatch(Dex.abilities.get(id).desc, /Pressure lowers/);
        }
    });
    it('Chandelure keeps Cursed Collection separate from its event abilities', () => {
        const rows = BattleAbilitySearch.prototype.getBaseResults.call({ dex: Dex, species: 'chandelure', format: 'gen9nofieldsinglesgame' });
        const events = rows.findIndex(r => r[0] === 'header' && r[1] === 'Special Event Abilities');
        assert(events > 0);
        assert(rows.slice(0, events).some(r => r[1] === 'cursedcollection'));
        assert(!rows.slice(events).some(r => r[1] === 'cursedcollection'));
        assert(rows.slice(0, events).some(r => r[1] === 'worldinashes'));
        assert(rows.slice(events).some(r => r[1] === 'soulfire'));
        assert(!rows.slice(0, events).some(r => r[1] === 'soulfire'));
        assert(!rows.some(r => r[1] === 'spectralscream'));
        assert(Dex.moves.get('spectralscream').exists);
    });
    for (const id of ['laprasaevian', 'omastar', 'kabutops', 'aerodactyl', 'cradily', 'armaldo', 'relicanth', 'rampardos', 'bastiodon', 'carracosta', 'tyrantrum', 'aurorus', 'aerodactylmega', 'tyrantrummega', 'aurorusmega'])
        it(id + ' exposes Relic Armor as a passive without a selectable duplicate', () => {
            const s = Dex.species.get(id);
            assert.deepEqual(s.passives, ['relicarmor']);
            assert(!Object.values(s.abilities).includes('Relic Armor'));
            assert(Dex.hasAbilityEffect(s, 'relicarmor'));
        });
    for (const id of ['apexpredator', 'tyrantdomain', 'auroradomain'])
        it(id + ' excludes migrated components from Includes', () => {
            assert(!Dex.getAbilityDisplayComponents(id).some(p => ['relicarmor', 'selfsufficient'].includes(p)));
        });
    it('regular Deep Chill keeps Oblivious with the new whole-attack Speed effect', () => {
        const a = Dex.abilities.get('deepchill');
        assert(Dex.getAbilityEffects(a.id).has('oblivious'));
        assert(a.desc.includes('opposing damaging move'));assert(Dex.getAbilityEffects(a.id).has('intimidate'));
        assert(!a.desc.includes('Torment'));
    });
    for (const id of ['nightmarepulse', 'pulsewaste', 'pulsefiltration', 'pulseblockade', 'pulsetriad', 'pulsebulwark', 'pulseeruption'])
        it(id + ' advertises exactly three turns without Amplifield extension', () => {
            const a = Dex.abilities.get(id);
            assert(a.desc.includes('exactly 3 turns'));
            assert(!/5 turns|5-turn|five turns/.test(a.desc));
        });
    it('contains settled fossil replacements and Uproot as a Venusaur move', () => {
        assert.equal(Dex.species.get('armaldo').abilities[0], 'Relic Claw');
        assert.equal(Dex.species.get('carracosta').abilities[0], 'Dredger');
        assert.equal(Dex.species.get('venusaur').abilities.S,undefined);
        assert(Dex.moves.get('uproot').exists);
        assert.deepEqual(require('../play.pokemonshowdown.com/data/learnsets').BattleLearnsets.venusaur.learnset.uproot, ['9L1']);
        assert(Dex.abilities.get('venamsstrike').exists);
        assert.deepEqual(Dex.species.get('sevipermega').passives, ['rivalmalice']);
    });
});
