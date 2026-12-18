'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const ts = require('typescript');
const source = fs.readFileSync('play.pokemonshowdown.com/js/client-mainmenu.js', 'utf8');
const tree = ts.createSourceFile('client.js', source, ts.ScriptTarget.Latest, true);
let implementation;
function visit(node) {
 if (ts.isPropertyAssignment(node) && node.name.getText() === 'koVerdict') implementation = node.initializer.getText();
 ts.forEachChild(node, visit);
}
visit(tree); assert(implementation); const verdict = new Function('return ' + implementation)();
function data(kos, samples = 32, extra = {}) {return Object.assign({kind:'sampled',samples,results:[{}, {kos,minPercent:10,maxPercent:90}]}, extra);}
describe('Calculator sampled KO verdicts', () => {
 it('shows all sampled KOs without claiming a guarantee', () => {
  assert.equal(verdict(data(32), 1), '100% OHKO (sampled)');
 });
 it('labels a partial observed frequency rather than exact probability', () => {
  assert.equal(verdict(data(5), 1), '15.6% OHKO (sampled)');
 });
 it('does not call zero sampled KOs impossible', () => {
  assert.equal(verdict(data(0), 1), '0% OHKO (sampled)');
 });
 it('uses actual KO outcomes, not maximum-HP damage thresholds', () => {
  const lowHP = data(32); lowHP.results[1].maxPercent = 20;
  assert.match(verdict(lowHP, 1), /^100% OHKO/);
  const survives = data(0); survives.results[1].minPercent = survives.results[1].maxPercent = 100;
  assert.match(verdict(survives, 1), /^0% OHKO/);
 });
 it('does not treat an unrecognized exhaustive-result schema as supported proof', () => {
  assert.equal(verdict(data(32, 32, {kind:'exact'}), 1), 'KO verdict unavailable');
 });
 it('rejects malformed counts and missing target results', () => {
  for (const value of [data(-1), data(33), data(1, 0), data(0.5), {}, null]) assert.equal(verdict(value, 1), 'KO verdict unavailable');
 });
 it('retains explicitly sampled semantics for legacy responses without kind', () => {
  assert.match(verdict(data(8, 32, {kind:undefined}), 1), /25% OHKO .*sampled/);
 });
 it('estimates whole move uses from current HP and ordinary rolls, even for multi-strike moves', () => {
  const d = data(0, 32, {resolved:{actors:[{}, {hp:200,maxhp:300}]}});
  d.results[1].normalRange = {min:100,max:120};
  d.results[1].criticalRange = {min:150,max:180};
  assert.equal(verdict(d, 1), 'Est. 2HKO');
  d.results[1].normalRange.min = 95;
  assert.equal(verdict(d, 1), 'Est. 2–3HKO');
  d.results[1].kos = 7;
  assert.equal(verdict(d, 1), '21.9% KO this use (sampled)');
 });
 it('avoids repeated-use estimates for powered moves, status, invalid rolls and blocked lethal damage', () => {
  const d = data(0, 32, {resolved:{actors:[{}, {hp:200,maxhp:200}]}});
  for (const range of [null, {min:0,max:0}, {min:200,max:210}, {min:95,max:10}]) {
   d.results[1].normalRange = range;
   assert.equal(verdict(d, 1), '0% OHKO (sampled)');
  }
  d.poweredMove = 'Genesis Supernova';
  d.results[1].normalRange = {min:100,max:110};
  assert.equal(verdict(d, 1), '0% OHKO (sampled)');
 });
 it('never infers a second-turn guarantee from one-action samples', () => {
  const result = verdict(data(0, 32, {results:[{}, {kos:0,minPercent:60,maxPercent:80}]}), 1);
  assert(!/2HKO|guaranteed 2/.test(result));
 });
});
