const assert=require('assert').strict;require('./battle.test');describe('Approved Sandslash client metadata',()=>{for(const[id,slots]of Object.entries({sandslash:{
	0: 'Dune Claws',
	1: 'Sturdy',
	H: 'Sand Force',
	S: 'Broken Sanctuary',
},sandslashreborn:{
	0: 'Dune Claws',
	1: 'Sturdy',
	H: 'Sand Force',
	S: 'Broken Sanctuary',
},sandslashalola:{0:'Glacier Claws',1:'Heatproof',H:'Battle Armor',S:'Frozen Devotion'}}))it(id+' has exact approved abilities and weather passive',()=>{assert.deepEqual(Dex.species.get(id).abilities,slots);assert.deepEqual(Dex.species.get(id).passives,id==='sandslashalola'?['slushrush']:['sandrush']);});for(const id of ['duneclaws','glacierclaws'])it(id+' has Tough Claws and concise cleanup description',()=>{assert.deepEqual([...Dex.getAbilityEffects(id)].sort(),[id,'toughclaws'].sort());assert(Dex.abilities.get(id).shortDesc.includes('STAB HP hits'));});});
