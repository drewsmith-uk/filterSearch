import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';
import filterSearch from 'filtersearch';

const require = createRequire(import.meta.url);
const bundle = readFileSync(require.resolve('filtersearch'), 'utf8');

function check(fn) {
  const { window } = new JSDOM('<input value="a"><ul><li>b</li></ul>');
  const { document } = window;
  const item = document.querySelector('li');
  const destroy = fn(document.querySelector('input'), item.parentElement);
  assert.equal(item.style.display, 'none');
  destroy();
  assert.equal(item.style.display, '');
  window.close();
}

test('ES module default import', () => check(filterSearch));
test('CommonJS export', () => check(require('filtersearch')));
test('classic browser script', () => {
  const context = { setTimeout, clearTimeout };
  runInNewContext(bundle, context);
  check(context.filterSearch);
});
test('AMD module', () => {
  let exported;
  function define(factory) { exported = factory(); }
  define.amd = {};
  runInNewContext(bundle, { define, setTimeout, clearTimeout });
  check(exported);
});
