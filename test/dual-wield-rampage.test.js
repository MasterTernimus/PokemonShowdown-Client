'use strict';const assert=require('assert').strict;require('./battle.test');
describe('Dual Wield and initial rampage client metadata',()=>{
for(const mode of ['singles','doubles','freeforall'])for(const sharp of [false,true])it(mode+' Dual Wield with Sharpness='+sharp,()=>{const m=Dex.moves.get('metalclaw'),profile=Dex.getDrillPowerProfile(m,n=>n==='Dual Wield'||sharp&&n==='Sharpness','',mode);assert.deepEqual(profile.hits,sharp?[1.5,0.15]:[0.6,0.6]);});
for (const mode of ['singles', 'doubles', 'freeforall']) it(mode + ' Bombardment does not grant Dual Wield', () => {
 const effects = Dex.getAbilityEffects('siegelauncher');
 assert(effects.has('stalwart'));
 assert(!effects.has('dualwield'));
 assert.deepEqual(Dex.species.get('blastoiseMega').passives, ['megalauncher']);
 for (const id of ['metalclaw', 'aurasphere', 'psychocut']) {
  assert.equal(Dex.getDrillPowerProfile(Dex.moves.get(id), name => effects.has(toID(name)), '', mode), null);
 }
});
for(const id of ['outrage','thrash','petaldance','ragingfury'])it(id+' initial target is opposing selectable',()=>{assert.equal(Dex.moves.get(id).target,'adjacentFoe');assert.match(Dex.moves.get(id).desc,/initial turn/);});
it('Mega Gyarados has Shipwreck and keeps Unleashed Ego',()=>{assert.deepEqual(Dex.species.get('gyaradosmega').passives,['shipwreck']);assert.equal(Dex.species.get('gyaradosmega').abilities[0],'Unleashed Ego');});
});
