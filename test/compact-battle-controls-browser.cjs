// Isolated browser regression: PS_SERVER_SOURCE, PLAYWRIGHT_MODULE, BROWSER_CHANNEL (optional).
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert').strict;
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
if (!process.env.PS_SERVER_SOURCE) throw Error('PS_SERVER_SOURCE is required');
const {Battle}=require(path.join(process.env.PS_SERVER_SOURCE,'dist/sim'));
const output=process.env.UI_ARTIFACT_DIR || require('os').tmpdir();
const root=path.resolve(__dirname,'../play.pokemonshowdown.com');
const server=http.createServer((req,res)=>{let file=path.join(root,decodeURIComponent(req.url.split('?')[0]));if(!fs.existsSync(file)&&req.url.startsWith('/config/'))file=path.join(root,'..',req.url.split('?')[0]);try{let body=fs.readFileSync(file);res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/octet-stream');res.end(body);}catch{res.statusCode=404;res.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL ? {channel:process.env.BROWSER_CHANNEL} : {})});try{
const page=await browser.newPage({viewport:{width:1280,height:960},hasTouch:true});const errors=[];page.on('pageerror',e=>{if(e.message!=='Failed to load because no supported source was found.')errors.push(e.message);});
await page.route('**/*',r=>{if(r.request().url().startsWith(base))return r.continue();const file=path.resolve(root,'.'+new URL(r.request().url()).pathname);if(file.startsWith(path.resolve(root)+path.sep)&&/\.(png|gif|svg|webp|jpg)$/.test(file)&&fs.existsSync(file))return r.fulfill({path:file});return r.abort();});
await page.goto(base+'/testclient.html');await page.waitForFunction(()=>window.app&&window.Storage&&window.Dex);
await page.evaluate(()=>{document.documentElement.classList.add('dark');Dex.resourcePrefix='/';app.send=()=>{};const add=app.addPopup;app.addPopup=function(t,d){if(d?.cantconnect)return;return add.apply(this,arguments);};while(app.popups.length)app.closePopup();Storage.whenTeamsLoaded.load();BattleSound.setMute(true);app.playNotificationSound=()=>{};});
if (!await page.evaluate(() => typeof BattleScene === 'function')) await page.addScriptTag({url:base+'/js/battle-animations.js'});
const team=['Togekiss','Scolipede','Lucario','Banette','Typhlosion','Kangaskhan'].map(species=>({species,ability:species==='Togekiss'?'Serene Grace':species==='Typhlosion'?'Plasma Eruption':'No Ability',teraType:'Stellar',moves:species==='Togekiss'?['gildedarrow','timeblade','protect','ancientpower']:['splash']}));
const b=new Battle({formatid:'gen9nofieldsinglesgame',challengeOptions:{gimmicks:2},p1:{name:'Preview',team},p2:{name:'Opponent',team:[{species:'Mew',ability:'No Ability',moves:['splash']}]}});b.makeChoices('team','team');
b.p1.pokemon.find(p => p.species.id === 'typhlosion').m.bankedPlasma = 2;
const roomid='battle-gen9nofieldsinglesgame-1002',request=b.getRequests('move')[0];
await page.evaluate(({roomid,log,request})=>{app.receive('>'+roomid+'\n|init|battle\n'+log);app.focusRoom(roomid);const r=app.rooms[roomid];r.battle.seekTurn(Infinity);r.receiveRequest(request);r.updateControls();},{roomid,log:b.log.join('\n'),request});
for(const width of [1280,390]){
await page.setViewportSize({width,height:960});await page.evaluate(id=>app.rooms[id].updateLayout(),roomid);
await page.locator('[name=terastallize]').check();assert(await page.locator('[name=terastallize]').isChecked());await page.locator('[name=terastallize]').uncheck();
assert.equal(await page.locator('.battle-move-grid [name=chooseMove]:visible').count(),4);assert.equal(await page.locator('.battle-move-grid .gilded-battle-profile:visible').count(),0);
const boxes=await page.locator('.battle-move-grid [name=chooseMove]:visible').evaluateAll(es=>es.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,w:e.clientWidth,sw:e.scrollWidth})));
assert(boxes.every(b=>b.sw<=b.w+1),'move overflow '+width);assert.equal(new Set(boxes.map(b=>b.y)).size,width===390?2:1);
const switches=await page.locator('.switchcontrols [name=chooseSwitch]').evaluateAll(es=>es.map(e=>({w:e.clientWidth,sw:e.scrollWidth})));assert(switches.every(b=>b.sw<=b.w+1),'switch overflow');
if (width === 390) {
 const controls = page.locator('.battle-controls:visible');
 assert.equal(await controls.locator('[name=chooseSwitch]:visible').count(), 0);
 await controls.getByRole('button', {name:'Switch', exact:true}).tap();
 assert.equal(await controls.locator('[name=chooseSwitch]:visible').count(), 5);
 assert.equal(await controls.locator('[name=chooseSwitch] .bench-pressure:visible').count(), 1);
 assert.match(await controls.locator('[name=chooseSwitch]').filter({hasText:'Typhlosion'}).innerText(), /Plasma ready/);
 await controls.screenshot({path:output+'/mobile-battle-switch.png'});
 await controls.getByRole('button', {name:'Attack', exact:true}).tap();
 assert.equal(await controls.locator('[name=chooseMove]:visible').count(), 4);
}
await page.locator('.battle-controls').screenshot({path:output+'/compact-battle-controls-'+width+'.png'});
console.log('PASS battle controls',width);
}
await page.setViewportSize({width:1280,height:960});
// Real requests exercise team ordering and both kinds of switching on a small touch screen.
await page.setViewportSize({width:320,height:568});
const controls = page.locator('#room-' + roomid + ' .battle-controls');
const receive = req => page.evaluate(({id,req}) => {const room=app.rooms[id];room.receiveRequest(req);room.updateControls();}, {id:roomid,req});
await page.evaluate(id => {const room=app.rooms[id];window.decisions=[];room.sendDecision=value=>window.decisions.push(value);}, roomid);
await receive(b.getRequests('teampreview')[0]);
await controls.locator('[name=chooseTeamPreview][value="3"]').tap();
assert.match(await page.evaluate(()=>window.decisions.at(-1)), /^team 4/);
await receive(request);
const decisionsBeforeInfo = await page.evaluate(()=>window.decisions.length);
await controls.locator('[name=inspectMove]').first().tap();
assert(await page.locator('.move-inspection:visible').count());
assert.equal(await page.evaluate(()=>window.decisions.length), decisionsBeforeInfo);
await page.evaluate(()=>app.closePopup());
await controls.getByRole('button',{name:'Switch',exact:true}).tap();
const gestures = await page.context().newCDPSession(page);
const bench = controls.locator('[name=chooseSwitch][value="3"]');
await bench.scrollIntoViewIfNeeded();
const box = await bench.boundingBox();
const point = {x:box.x + box.width / 2, y:box.y + box.height / 2};
const touch = (type, points) => gestures.send('Input.dispatchTouchEvent', {type, touchPoints:points});
const before = await page.evaluate(()=>window.decisions.length);
await touch('touchStart',[point]);
await touch('touchMove',[{x:point.x,y:point.y - 50}]);
await touch('touchEnd',[]);
assert.equal(await page.evaluate(()=>window.decisions.length),before,'scroll submitted a switch');
await bench.scrollIntoViewIfNeeded();
const held = await bench.boundingBox();
await touch('touchStart',[{x:held.x + held.width / 2,y:held.y + held.height / 2}]);
await page.waitForFunction(()=>BattleTooltips.isLocked);
await touch('touchEnd',[]);
assert.equal(await page.evaluate(()=>window.decisions.length),before,'inspecting a teammate submitted a switch');
await controls.locator('[name=chooseSwitch][value="5"]').tap();
assert.deepEqual(await page.evaluate(()=>window.decisions.at(-1)), ['switch 6']);
b.p1.active[0].switchFlag=true;
await receive(b.getRequests('switch')[0]);
assert.equal(await controls.locator('[name=selectSwitch]:visible').count(),0);
await controls.locator('[name=chooseSwitch][value="2"]').tap();
assert.deepEqual(await page.evaluate(()=>window.decisions.at(-1)), ['switch 3']);
b.p1.active[0].switchFlag=false;
await page.setViewportSize({width:700,height:360});
await receive(request);
await controls.getByRole('button',{name:'Switch',exact:true}).tap();
await controls.locator('[name=chooseSwitch][value="5"]').tap();
assert.deepEqual(await page.evaluate(()=>window.decisions.at(-1)), ['switch 6']);
await page.setViewportSize({width:1280,height:960});
console.log('PASS touch team preview, voluntary switch, and forced replacement');
// Exercise optional move menus with the real client request renderer.
for(const kind of ['z','max']){
const variant=JSON.parse(JSON.stringify(request));if(kind==='z'){variant.active[0].canZMove=variant.active[0].moves.map(m=>({move:m.move,target:m.target}));delete variant.active[0].canDynamax;}else{delete variant.active[0].canZMove;variant.active[0].canDynamax=true;variant.active[0].maxMoves={maxMoves:variant.active[0].moves.map(m=>({move:'Max Strike',target:'normal'}))};}
await page.evaluate(({roomid,variant})=>app.rooms[roomid].receiveRequest(variant),{roomid,variant});const toggle=page.locator('[name='+ (kind==='z'?'zmove':'dynamax')+']');await toggle.check();assert.equal(await page.locator('.movebuttons-'+kind+' [name=chooseMove]:visible').count(),4);assert.equal(await page.locator('.movebuttons-no'+kind+' [name=chooseMove]:visible').count(),0);await toggle.uncheck();assert.equal(await page.locator('.movebuttons-no'+kind+' [name=chooseMove]:visible').count(),4);
}
await page.evaluate(({roomid,request})=>app.rooms[roomid].receiveRequest(request),{roomid,request});
await page.setViewportSize({width:1280,height:540});await page.evaluate(id=>app.rooms[id].updateLayout(),roomid);await page.locator('[name=selectSwitch]').click();assert.equal(await page.locator('.switchcontrols [name=chooseSwitch]:visible').count(),5);await page.locator('[name=selectMove]').click();assert.equal(await page.locator('.battle-move-grid [name=chooseMove]:visible').count(),4);console.log('PASS Z/Max toggles and short-window Attack/Switch controls');
await page.setViewportSize({width:1280,height:960});
const d=new Battle({formatid:'gen9nofielddoublesbattle',p1:{name:'Preview',team:[{species:'Glimmora',ability:'No Ability',moves:['mortalspin']},{species:'Chansey',ability:'No Ability',moves:['splash']}]},p2:{name:'Opponent',team:[{species:'Chansey',ability:'No Ability',moves:['splash']},{species:'Blissey',ability:'No Ability',moves:['splash']}]}});d.makeChoices('team 12','team 12');
await page.setViewportSize({width:390,height:680});
const dr='battle-gen9doublescustomgame-1003';await page.evaluate(({id,log,req})=>{app.receive('>'+id+'\n|init|battle\n'+log);app.focusRoom(id);const r=app.rooms[id];r.battle.seekTurn(Infinity);r.receiveRequest(req);},{id:dr,log:d.log.join('\n'),req:d.getRequests('move')[0]});await page.locator('#room-'+dr+' [name=chooseMove]').first().tap();await page.locator('#room-'+dr+' .battle-controls').screenshot({path:output+'/mobile-battle-targets.png'});assert.equal(await page.locator('#room-'+dr+' [name=chooseMoveTarget][value="1"]').count(),1);assert.equal(await page.locator('#room-'+dr+' [name=chooseMoveTarget][value="2"]').count(),1);await page.locator('#room-'+dr+' [name=chooseMoveTarget][value="2"]').tap();assert.equal(await page.evaluate(id=>app.rooms[id].choice.choices[0],dr),'move 1 2');d.destroy();console.log('PASS Mortal Spin selects one opponent in doubles');
const levee = new Battle({formatid:'gen9nofieldsinglesgame',
 p1:{name:'Preview',team:[{species:'Swampert',item:'Swampertite',moves:['watergun']}]},
 p2:{name:'Opponent',team:[{species:'Blissey',ability:'No Ability',moves:['splash']}]}});
try {
 const id='battle-gen9nofieldsinglesgame-1008';
 const display=async (log,init=false)=>page.evaluate(({id,log,init})=>{
  app.receive('>'+id+'\n'+(init?'|init|battle\n':'')+log);
  if(init)app.focusRoom(id);
  app.rooms[id].battle.seekTurn(Infinity);
 },{id,log,init});
 levee.makeChoices('team 1','team 1');
 levee.makeChoices('move watergun mega','move splash');
 await display(levee.log.join('\n'),true);
 const badge=page.locator('#room-'+id+' .statbar .pressure-badge');
 assert.equal((await badge.innerText()).trim().endsWith('Levee 1/2'),true);
 await badge.hover({timeout:4000});
 const chargeTip=page.locator('#tooltipwrapper .tooltip');
 await chargeTip.waitFor({state:'visible',timeout:3000});
 assert.match(await chargeTip.innerText(),/Next.*Water or Ground/s);
 assert.match(await chargeTip.innerText(),/Payoff.*Mudbank/s);
 await page.mouse.move(0,0);
 let start=levee.log.length;
 levee.makeChoices('move watergun','move splash');
 await display(levee.log.slice(start).join('\n'));
 assert.equal(await badge.count(),1);
 assert.match(await badge.innerText(),/Levee ready/);
 assert.match(await badge.getAttribute('data-help'),/Mudbank/);
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:960});
  await page.evaluate(id=>app.rooms[id].updateLayout(),id);
  assert(await badge.evaluate(el=>{const r=el.getBoundingClientRect(),s=el.closest('.statbar').getBoundingClientRect();
   return r.width>0 && r.left>=s.left-1 && r.right<=s.right+1;}));
  if(width===390)await page.locator('#room-'+id+' .battle').first().screenshot({path:output+'/levee-ready-mobile.png'});
 }
 start=levee.log.length;
 levee.makeChoices('move watergun','move splash');
 await display(levee.log.slice(start).join('\n'));
 assert.equal(await badge.count(),0);
 assert(await page.evaluate(id=>app.rooms[id].battle.sides[0].sideConditions.mudbank[2]>0,id));
 console.log('PASS real Mega Swampert charge, ready badge and release to Mudbank');
} finally { levee.destroy(); }
// Replay public effects together so badges are measured with the real client fonts.
{
 const id='battle-gen9newworlddoubles-1099';
 const log=['|gen|9','|gametype|doubles','|player|p1|Blue|1','|player|p2|Red|2','|start',
  '|switch|p1a: Scizor|Scizor|54/100','|switch|p1b: Lapras|Lapras|100/100',
  '|switch|p2a: Gardevoir|Gardevoir-Void-Mega|100/100','|switch|p2b: Omastar|Omastar|100/100',
  '|-fieldstart|move: New World Terrain','|turn|15','|-boost|p2a: Gardevoir|def|1',
  '|-boost|p2a: Gardevoir|spd|1','|-unboost|p2a: Gardevoir|spa|1',
  '|-start|p2a: Gardevoir|relicarmorfield|[silent]','|-start|p2a: Gardevoir|envycharge|[silent]',
  "|-start|p1a: Scizor|move: Siren's Wrath"];
 await page.evaluate(({id,log})=>{
  app.receive('>'+id+'\n|init|battle\n'+log.join('\n'));
  app.focusRoom(id);
  app.rooms[id].battle.seekTurn(Infinity);
  app.rooms[id].updateControls();
 },{id,log});
 const arena=page.locator('#room-'+id+' .battle').first();
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:850});
  await page.evaluate(id=>app.rooms[id].updateLayout(),id);
  const bars=await arena.locator('.lstatbar:visible').evaluateAll(elements=>elements.map(el=>{
   const r=el.querySelector('.hpbar').getBoundingClientRect();
   return {left:r.left,right:r.right,height:el.querySelector('.status').offsetHeight};
  }).sort((a,b)=>a.left-b.left));
  assert.equal(bars.length,2);
  assert(bars[0].right < bars[1].left && bars.every(bar=>bar.height<=35));
  assert.equal(await arena.locator('.stat-stage').count(),3);
  assert.equal(await arena.locator('.compact-effect-line span').first().innerText(),'New World');
 }
 const checkTip=async (selector,expected)=>{
  await arena.locator(selector).first().tap();
  const tip=page.locator('#tooltipwrapper .tooltip').first();
  assert.match(await tip.innerText(),expected);
  assert((await tip.boundingBox()).height>20);
  await tip.tap({position:{x:6,y:6}});
 };
 await checkTip('.pressure-tide',/Siren.*Wrath[\s\S]*25%/);
 await checkTip('.relic-armor-badge',/Rock typing/);
 await checkTip('.stat-stage.bad',/0.67x SpA/);
 await page.evaluate(id=>{
  const battle=app.rooms[id].battle;
  for(const effect of ['ingrain','snarevine','motherguard','powershift','sirensveil']){
   battle.runMinor(['-start','p2a: Gardevoir',effect],{silent:'.'});
  }
 },id);
 await checkTip('.status-more',/Mother Guard/);
 assert(await arena.locator('.status-more').evaluate(el=>el.parentElement.offsetHeight<=35));
 console.log('PASS doubles HP spacing, status overflow and mobile badge details');
}
const cocoonBattle=new Battle({formatid:'gen9nofieldsinglesgame',p1:{name:'Preview',team:[{species:'Ariados',ability:'Insomnia',item:'Aridiate',moves:['splash']}]},p2:{name:'Opponent',team:[{species:'Mew',ability:'No Ability',moves:['splash','tackle']}]}});
cocoonBattle.makeChoices('team 1','team 1');cocoonBattle.makeChoices('move splash mega','move splash');
const cocoonRoom='battle-gen9nofieldsinglesgame-1004';
await page.evaluate(({id,log})=>{app.receive('>'+id+'\n|init|battle\n'+log);app.focusRoom(id);app.rooms[id].battle.seekTurn(Infinity);},{id:cocoonRoom,log:cocoonBattle.log.join('\n')});
const cocoonBadge=page.locator('#room-'+cocoonRoom+' .ability-active-cocoon');
assert.equal(await cocoonBadge.count(),1);assert.equal(await cocoonBadge.textContent(),'Cocoon');
for(const width of [1280,390]){await page.setViewportSize({width,height:960});await page.evaluate(id=>app.rooms[id].updateLayout(),cocoonRoom);const fits=await cocoonBadge.evaluate(el=>{const box=el.getBoundingClientRect(),bar=el.closest('.statbar').getBoundingClientRect();return box.width<=bar.width&&box.height<24;});assert(fits);await page.locator('#room-'+cocoonRoom+' .battle').screenshot({path:output+'/cocoon-indicator-'+width+'.png'});}
const consumedAt=cocoonBattle.log.length;cocoonBattle.makeChoices('move splash','move tackle');
await page.evaluate(({id,log})=>{app.receive('>'+id+'\n'+log);app.rooms[id].battle.seekTurn(Infinity);},{id:cocoonRoom,log:cocoonBattle.log.slice(consumedAt).join('\n')});
assert.equal(await cocoonBadge.count(),0);cocoonBattle.destroy();console.log('PASS Cocoon badge: desktop/mobile layout and removal after absorbed hit');
const flameBattle = new Battle({formatid:'gen9nofieldsinglesgame',
 p1:{name:'Hammer',team:[{species:'Tinkaton',level:50,ability:'Apocalyptic Flame',moves:['Time Blade','Gigaton Hammer','Astonish','Swords Dance']}]},
 p2:{name:'Weather',team:[{species:'Castform',moves:['Splash','Water Gun']}]}
});
flameBattle.makeChoices('team 1','team 1');
const flameRoom = 'battle-gen9nofieldsinglesgame-1007';
await page.evaluate(({id,log,req}) => {
 app.receive('>'+id+'\n|init|battle\n'+log); app.focusRoom(id);
 const room=app.rooms[id]; room.battle.seekTurn(Infinity); room.receiveRequest(req);
}, {id:flameRoom,log:flameBattle.log.join('\n'),req:flameBattle.getRequests('move')[0]});
const flameControls = page.locator('#room-'+flameRoom+' .battle-controls');
for (const width of [1280,390]) {
 await page.setViewportSize({width,height:900});
 await page.evaluate(id=>app.rooms[id].updateLayout(),flameRoom);
 const hammer = flameControls.locator('.move-name').filter({hasText:'Gigaton Hammer'});
 assert(await hammer.evaluate(el=>el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight)+1), 'Gigaton Hammer wraps at '+width);
 const marker = await flameControls.locator('.move-inspect').first().boundingBox();
 assert(marker && marker.width <= 24 && marker.height >= 44, 'compact info button at '+width);
 await hammer.locator('xpath=ancestor::div[contains(@class,"battle-move-grid")][1]').screenshot({path:output+'/tinkaton-moves-'+width+'.png'});
}
const flameBadge = page.locator('#room-'+flameRoom+' .statbar .flame-mark');
const playFlameTurn = async (first, second) => {
 const offset=flameBattle.log.length;
 flameBattle.makeChoices(first, second);
 await page.evaluate(({id,log}) => {app.receive('>'+id+'\n'+log);app.rooms[id].battle.seekTurn(Infinity);},
  {id:flameRoom,log:flameBattle.log.slice(offset).join('\n')});
};
assert.equal(await flameBadge.count(),0);
await playFlameTurn('move gigatonhammer','move splash');
await flameBadge.waitFor({state:'visible'});
await flameBadge.tap({timeout:3000});
assert.match(await page.locator('#tooltipwrapper').innerText(),/next damaging attack deals 30% less damage/);
const flameTip = page.locator('#tooltipwrapper .tooltip-apocalypticflame');
const tipBox = await flameTip.boundingBox();
assert(tipBox && tipBox.y >= 0 && tipBox.height > 40, 'the complete Flame Mark tooltip fits onscreen');
await flameTip.screenshot({path:output+'/flame-mark-details.png'});
await page.setViewportSize({width:1280,height:900});
await page.evaluate(id=>{BattleTooltips.hideTooltip();app.rooms[id].updateLayout();},flameRoom);
await flameBadge.locator('xpath=ancestor::div[contains(@class,"statbar")][1]').screenshot({path:output+'/castform-flame-mark.png'});
await playFlameTurn('move swordsdance','move watergun');
assert.equal(await flameBadge.count(),0);
flameBattle.destroy();
console.log('PASS Gigaton Hammer fits and Flame Mark opens on tap and clears after a special hit');
await page.setViewportSize({width:1280,height:960});
await page.evaluate(()=>{app.joinRoom('teambuilder');app.focusRoom('teambuilder');const r=app.rooms.teambuilder;const team={name:'UI preview',format:'gen9nofieldsinglesgame',gen:9,dex:Dex,capacity:6,team:''};Storage.teams=[team];r.curTeam=team;r.curTeamLoc=0;r.curSetList=[{species:'',ability:'',moves:[],item:'',evs:{},nature:'Serious'}];Storage.activeSetList=r.curSetList;r.curSet=r.curSetList[0];r.curSetLoc=0;r.curChartName='pokemon';r.curChartType='pokemon';r.updateSetView();r.updateChart();window.passiveLookups=0;const get=Dex.getPassiveAbilityDetails;Dex.getPassiveAbilityDetails=function(){window.passiveLookups++;return get.apply(this,arguments);};const ids=['alomomola','ampharosavevian','archaludon','banettemega','butterfree','charizardmegay','kingambit'];r.search.$el.html('<ul class="utilichart">'+ids.filter(id=>Dex.species.get(id).exists).map(id=>r.search.renderPokemonRow(Dex.species.get(id),'',0,0)).join('')+'</ul>');});
assert.equal(await page.locator('.species-info-button').count(),0);
assert.equal(await page.evaluate(()=>window.passiveLookups),0);
const badge=page.locator('.pokemon-passive-badge').first();await badge.hover();assert.equal(await page.locator('.pokemon-passive-tooltip:visible').count(),0);await badge.click();assert.equal(await page.locator('.pokemon-passive-tooltip:visible').count(),1);assert.equal(await page.evaluate(()=>app.rooms.teambuilder.curSet.species),'');
await page.mouse.wheel(0,100);await page.waitForFunction(()=>!document.querySelector('.pokemon-passive-badge[aria-expanded="true"]'));
await badge.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.pokemon-passive-tooltip:visible').count(),1);await page.keyboard.press('Escape');assert.equal(await page.locator('.pokemon-passive-tooltip:visible').count(),0);
for(const width of [1280,390]){await page.setViewportSize({width,height:960});if(width===390)await page.evaluate(()=>app.rooms.teambuilder.mobileBuilderView(true));await page.locator('.teambuilder-results:visible .utilichart:visible').last().screenshot({path:output+'/compact-pokemon-list-'+width+'.png'});}
const lifecycle = await page.evaluate(() => {
 const r=app.rooms.teambuilder, el=r.el;
 const count=()=>($._data(el,'events').pointerdown||[]).filter(h=>h.namespace==='passivehelp').length;
 const before=count(), listeners=new Set(), add=el.addEventListener, remove=el.removeEventListener;
 el.addEventListener=function(type,callback,...args){if(type==='scroll')listeners.add(callback);return add.call(this,type,callback,...args);};
 el.removeEventListener=function(type,callback,...args){if(type==='scroll')listeners.delete(callback);return remove.call(this,type,callback,...args);};
 try {
  for(let i=0;i<30;i++)r.updateSetView();
  const after=count(), active=listeners.size;
  r.updateTeamView();
  const left=count(), remaining=listeners.size;
  r.updateSetView();
  const reopened=count(), exits=[];
  for(const method of ['showRosterProfiles','showToolsManager','showTeamValidation']) {
   r[method]();r.updateChart();exits.push([count(),listeners.size]);
   r.profilesView=false;r.toolsView=false;r.validationView=false;r.updateSetView();
  }
  return {before,after,active,left,remaining,reopened,exits};
 } finally {el.addEventListener=add;el.removeEventListener=remove;}
});
assert.deepEqual(lifecycle,{before:1,after:1,active:2,left:0,remaining:0,reopened:1,exits:[[0,0],[0,0],[0,0]]});
console.log('PASS 30 editor rebuilds and team navigation: search handlers stay bounded and are removed on exit');
assert.deepEqual(errors,[]);console.log('PASS teambuilder: no eager descriptions, no hover panels, click/keyboard details, scroll closes, no accidental selection');b.destroy();
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
