#!/usr/bin/env node
// Load-order check for the board's scripts (docs/board/README.md, rule 1):
// code that runs at load (top level, IIFEs, synchronous callbacks and the
// functions they call) must not use a name only declared in a later file of
// docs/board/. The files and their order come from docs/index.html.
//   node tests/load-order.js       (needs acorn and acorn-walk: CI installs them)
const path = require('path');
const DOCS = path.resolve(__dirname, '..', 'docs');
const order = [...require('fs').readFileSync(path.join(DOCS, 'index.html'), 'utf8').matchAll(/<script src="([^"?]+)\?v=/g)].map((m) => path.join(DOCS, m[1]));
const acorn = require('acorn');
const walk = require('acorn-walk');
const fs = require('fs');
const files = process.argv.length > 2 ? process.argv.slice(2) : order;
const DEFER = new Set(['setTimeout', 'setInterval', 'addEventListener', 'then', 'catch', 'finally', 'requestAnimationFrame', 'queueMicrotask', 'observe', 'on', 'once', 'whenReady']);
const declIn = new Map(); // name -> file index
const fnBody = new Map(); // name -> function node (top-level function declarations / const arrow)
const asts = files.map((f, i) => {
  const ast = acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 2023, sourceType: 'script', locations: true, allowHashBang: true });
  for (const st of ast.body) {
    if (st.type === 'FunctionDeclaration') { declIn.set(st.id.name, i); fnBody.set(st.id.name, st); }
    if (st.type === 'ClassDeclaration') declIn.set(st.id.name, i);
    if (st.type === 'VariableDeclaration') for (const d of st.declarations) {
      const names = []; const collect = (p) => { if (!p) return; if (p.type === 'Identifier') names.push(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => collect(q.value || q.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(collect); else if (p.type === 'RestElement') collect(p.argument); else if (p.type === 'AssignmentPattern') collect(p.left); };
      collect(d.id);
      for (const n of names) { declIn.set(n, i); if (d.init && /Function|Arrow/.test(d.init.type)) fnBody.set(n, d.init); }
    }
  }
  return ast;
});
function locals(fn) {
  const set = new Set();
  const add = (p) => { if (!p) return; if (p.type === 'Identifier') set.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((q) => add(q.value || q.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(add); else if (p.type === 'RestElement') add(p.argument); else if (p.type === 'AssignmentPattern') add(p.left); };
  (fn.params || []).forEach(add);
  walk.full(fn.body, (n) => { if (n.type === 'VariableDeclarator') add(n.id); if (n.type === 'FunctionDeclaration' && n.id) set.add(n.id.name); if (/Function|Arrow/.test(n.type)) (n.params || []).forEach(add); if (n.type === 'CatchClause') add(n.param); });
  return set;
}
// Identifiers used when `node` runs now (not inside deferred callbacks).
function usedNow(node, shadow = new Set()) {
  const out = [];
  const visit = (n, parent) => {
    if (!n || typeof n.type !== 'string') return;
    if (/FunctionExpression|ArrowFunctionExpression|FunctionDeclaration/.test(n.type) && parent !== 'run') return; // defined, not run
    if (n.type === 'Identifier') { if (!shadow.has(n.name)) out.push([n.name, n.loc.start.line]); return; }
    if (n.type === 'MemberExpression') { visit(n.object); if (n.computed) visit(n.property); return; }
    if (n.type === 'Property') { if (n.computed) visit(n.key); visit(n.value); return; }
    if (n.type === 'CallExpression' || n.type === 'NewExpression') {
      const c = n.callee;
      if (/FunctionExpression|Arrow/.test(c.type)) visit(c.body, 'run'); // IIFE
      else visit(c);
      const name = c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' && !c.computed ? c.property.name : '';
      for (const a of n.arguments) {
        if (/FunctionExpression|Arrow/.test(a.type)) { if (!DEFER.has(name)) visit(a.body, 'run'); }
        else visit(a);
      }
      return;
    }
    for (const k of Object.keys(n)) { if (k === 'loc' || k === 'start' || k === 'end') continue; const v = n[k]; if (Array.isArray(v)) v.forEach((x) => visit(x)); else if (v && typeof v.type === 'string') visit(v); }
  };
  visit(node, 'run');
  return out;
}
const problems = new Set();
asts.forEach((ast, i) => {
  const seenFn = new Set();
  const check = (uses, via) => {
    for (const [name, line] of uses) {
      const j = declIn.get(name);
      if (j != null && j > i && /\/board\//.test(files[i]) && /\/board\//.test(files[j])) problems.add(`${files[i]}:${line} uses ${name} (declared in ${files[j]}) at load${via ? ` via ${via}` : ''}`);
      if (fnBody.has(name) && !seenFn.has(name)) { seenFn.add(name); const f = fnBody.get(name); if (!f.async) check(usedNow(f.body, locals(f)), via ? `${via} → ${name}` : name); }
    }
  };
  for (const st of ast.body) {
    if (st.type === 'FunctionDeclaration') continue;
    if (st.type === 'VariableDeclaration') { for (const d of st.declarations) if (d.init && !/Function|Arrow/.test(d.init.type)) check(usedNow(d.init)); continue; }
    check(usedNow(st));
  }
});
console.log(problems.size ? [...problems].map((x) => x.replace(DOCS + '/', '')).join('\n') : `load order ok (${files.length} files)`);
process.exit(problems.size ? 1 : 0);
