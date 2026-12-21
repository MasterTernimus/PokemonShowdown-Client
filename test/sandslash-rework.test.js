const assert=require('assert').strict;require('./battle.test');describe('Approved Sandslash client metadata',()=>{for(const[id,slots]of Object.entries({sandslash:{
	0: 'Dune Claws',
	1: 'Sturdy',
	H: 'Broken Sanctuary',
	S: 'Sand Force',
},sandslashreborn:{
	0: 'Dune Claws',
	1: 'Sturdy',
	H: 'Broken Sanctuary',
	S: 'Sand Force',
},sandslashalola:{0:'Glacier Claws',1:'Heatproof',H:'Frozen Devotion',S:'Battle Armor'}}))it(id+' has exact approved abilities and weather passive',()=>{assert.deepEqual(Dex.species.get(id).abilities,slots);assert.deepEqual(Dex.species.get(id).passives,id==='sandslashalola'?['slushrush']:['sandrush']);});for(const id of ['duneclaws','glacierclaws'])it(id+' has Tough Claws and concise cleanup description',()=>{assert.deepEqual([...Dex.getAbilityEffects(id)].sort(),[id,'toughclaws'].sort());assert(Dex.abilities.get(id).shortDesc.includes('STAB HP hits'));});});
