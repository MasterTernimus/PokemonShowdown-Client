// Isolated browser regression: PS_SERVER_SOURCE, PLAYWRIGHT_MODULE, BROWSER_CHANNEL (optional).
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert').strict;
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
if (!process.env.PS_SERVER_SOURCE) throw Error('PS_SERVER_SOURCE is required');
const {Battle}=require(path.join(process.env.PS_SERVER_SOURCE,'dist/sim'));
const output=process.env.UI_ARTIFACT_DIR || require('os').tmpdir();
const root=path.resolve(__dirname,'../play.pokemonshowdown.com');
const server = http.createServer((req, res) => {
 try {
  const pathname = decodeURIComponent(req.url.split('?')[0]);
  let file = path.resolve(root, '.' + pathname);
  if (!file.startsWith(root + path.sep)) throw Error('Invalid path');
  if (!fs.existsSync(file) && pathname.startsWith('/config/')) {
   const config = path.resolve(root, '../config');
   file = path.resolve(config, pathname.slice('/config/'.length));
   if (!file.startsWith(config + path.sep)) throw Error('Invalid config path');
  }
  const body = fs.readFileSync(file);
  const mime = {'.js':'application/javascript', '.css':'text/css', '.html':'text/html'};
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  res.end(body);
 } catch {
  res.statusCode = 404;
  res.end();
 }
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true,...(process.env.BROWSER_CHANNEL ? {channel:process.env.BROWSER_CHANNEL} : {})});try{
const page=await browser.newPage({viewport:{width:1280,height:960},hasTouch:true});const errors=[];page.on('pageerror',e=>{if(e.message!=='Failed to load because no supported source was found.')errors.push(e.message);});
await page.route('**/*',r=>{if(r.request().url().startsWith(base))return r.continue();const file=path.resolve(root,'.'+new URL(r.request().url()).pathname);if(file.startsWith(path.resolve(root)+path.sep)&&/\.(png|gif|svg|webp|jpg)$/.test(file)&&fs.existsSync(file))return r.fulfill({path:file});return r.abort();});
await page.goto(base+'/testclient.html');await page.waitForFunction(()=>window.app&&window.Storage&&window.Dex);
await page.evaluate(()=>{document.documentElement.classList.add('dark');Dex.resourcePrefix='/';app.send=()=>{};const add=app.addPopup;app.addPopup=function(t,d){if(d?.cantconnect)return;return add.apply(this,arguments);};while(app.popups.length)app.closePopup();Storage.whenTeamsLoaded.load();BattleSound.setMute(true);app.playNotificationSound=()=>{};});
if (!await page.evaluate(() => typeof BattleScene === 'function')) await page.addScriptTag({url:base+'/js/battle-animations.js'});

const {chargeRaid, tickRaids} = require(path.join(process.env.PS_SERVER_SOURCE, 'dist/sim/gmax-raid'));
const cards = [];
for (const [species, move, role, phase, rage] of [
 ['Charizard','ember','Ravager','Rampage','Cataclysm'],
 ['Blastoise','watergun','Titan','Fortress','Last Bastion'],
 ['Venusaur','vinewhip','Overlord','Dominion','Absolute Dominion'],
]) {
 const id = 'battle-gen9mistyfieldadrienn-' + (83100 + cards.length);
 const b = new Battle({formatid:'gen9mistyfieldadrienn', seed:[1,2,3,4]});
 b.setPlayer('p1',{name:'Player',team:[{species, moves:[move],gigantamax:true}]});
 b.setPlayer('p2',{name:'Foe',team:[{species:'Blissey',moves:['splash','tackle']}]});
 b.makeChoices('team 1','team 1');
 b.makeChoices('move 1 dynamax','move 1');
 const p = b.p1.active[0];
 let offset = 0;
 const card = [];
 async function check(label, tip) {
  const initial = offset === 0;
  const log = b.log.slice(offset).join('\n');
  offset = b.log.length;
  await page.evaluate(({id,log,initial})=>{
   app.receive('>'+id+'\n'+(initial?'|init|battle\n':'')+log);
   if(initial)app.focusRoom(id);
   app.rooms[id].battle.seekTurn(Infinity);
  },{id,log,initial});
  const badge=page.locator('#room-'+id+' .statbar .raid-badge');
  await badge.waitFor({state:'visible',timeout:5000});
  assert((await badge.innerText()).includes(label), await badge.innerText());
  assert(await badge.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await badge.hover({timeout:4000});
  const popup=page.locator('#tooltipwrapper .tooltip');
  await popup.waitFor({state:'visible',timeout:4000});
  assert((await popup.innerText()).includes(tip),await popup.innerText());
  card.push(await badge.evaluate(e=>e.parentElement.innerHTML));
  if (role==='Titan' && label===phase) {
   assert.equal(await page.locator('#room-'+id+' .raid-barrier').count(),1);
   await page.screenshot({clip:{x:0,y:0,width:640,height:526},path:path.join(output,'raid-battle.png')});
   await page.locator('#room-'+id+' .raid-barrier').hover({timeout:4000});
   assert.match(await popup.innerText(),/Dynamax Cannon/);
  }
  await page.mouse.move(0,0);
 }
 await check(role,phase);
 chargeRaid(p,2);
 await check(phase, rage);
 for (let i=0;i<3;i++) tickRaids(b);
 await check('Rest', 'Charging resumes after 2 turns.');
 p.hp=Math.floor(p.maxhp/2);
 b.actions.useMove('tackle', b.p2.active[0], {target:p});
 assert(p.m.raid.enraged, b.log.slice(-8).join('\n'));
 await check(rage, 'Active.');
 cards.push(card);
 b.destroy();
}

// Verify both information buttons in the actual teambuilder at phone width.
await page.setViewportSize({width:390,height:760});
for (const [kind, id, checkText] of [
 ['ability', 'plasmaeruption', '75% of the primary foe'],
 ['item', 'primordialorb', 'cannot be taken'],
]) {
 await page.evaluate(({kind,id})=>{
  const search=Object.create(window.BattleSearch.prototype);
  search.renderAll=true;
  const html=kind==='ability'?search.renderAbilityRow(Dex.abilities.get(id),0,0):search.renderItemRow(Dex.items.get(id),0,0);
  const button=$(html).find('.ability-picker-info')[0];
  if (!button) throw Error('Missing help for '+id);
  window.TeambuilderRoom.prototype.showAbilityPickerDetails({currentTarget:button,preventDefault(){},stopPropagation(){}});
 },{kind,id});
 const reader=page.locator('.effect-reader');
 await reader.waitFor({state:'visible',timeout:5000});
 assert(await reader.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 if(kind==='ability'){
  assert(!(await reader.innerText()).includes(checkText));
  await reader.locator('summary').click({timeout:3000});
 }
 assert((await reader.innerText()).includes(checkText),await reader.innerText());
 await page.locator('.ps-popup:has(.effect-reader) button[name=close]').click({timeout:3000});
 await reader.waitFor({state:'hidden',timeout:3000});
}
console.log('Mobile ability and item details verified');
assert.deepEqual(errors,[]);
const gallery=await browser.newPage({viewport:{width:732,height:259},deviceScaleFactor:2});
await gallery.setContent('<style>'+fs.readFileSync(path.join(root,'style/battle.css'),'utf8')+`
body{margin:0;background:#111928;color:#e5edfa;font:14px Segoe UI, sans-serif;padding:20px}
h1{font-size:16px;margin:0 0 16px;font-weight:600}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
.grid .statbar{position:static;display:flex;justify-content:center;align-items:center;width:auto;height:47px;background:#202e43;border-radius:5px;opacity:1;text-align:center}
.grid .status{width:150px;justify-content:center;margin:0}
.grid header{text-align:center;font-size:12px;color:#c2d0e6}
</style><h1>Gigantamax &nbsp;·&nbsp; Raid phases</h1><div class="grid">`+
 ['Charging','Awakened','Enraged','Recovery'].map(label=>'<header>'+label+'</header>').join('')+
 cards.map(row=>[0,1,3,2].map(i=>'<div class="statbar"><div class="status">'+row[i]+'</div></div>').join('')).join('')+'</div>');
await gallery.screenshot({path:path.join(output,'raid-phases.png')});
console.log('3 classes, 12 battle displays, 12 hover checks and Titan barrier verified');
} finally { await browser.close();server.close(); }
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
