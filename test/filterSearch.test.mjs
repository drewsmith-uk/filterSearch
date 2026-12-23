import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import filterSearch from 'filtersearch';

function fixture(t, html = `
  <input><ul><li>Red <b>Apple</b></li><li>Green apple</li><li>Red pear</li></ul>
`) {
  const { window } = new JSDOM(html);
  const { document } = window;
  globalThis.document = document;
  t.after(() => {
    delete globalThis.document;
    window.close();
  });
  const input = document.querySelector('input');
  const list = document.querySelector('ul');
  function edit(value, field = input) {
    field.value = value;
    field.dispatchEvent(new window.Event('input', { bubbles: true }));
  }
  function visible() {
    return Array.from(document.querySelectorAll('li'))
      .filter(item => window.getComputedStyle(item).display !== 'none')
      .map(item => item.textContent);
  }
  return { input, list, document, edit, visible };
}

test('matches all terms in any order across descendant text', t => {
  const { edit, visible, list } = fixture(t);
  filterSearch('input', list);
  edit('  APP\t  reD ');
  assert.deepEqual(visible(), ['Red Apple']);
  edit('pear green');
  assert.deepEqual(visible(), []);
  edit('   ');
  assert.equal(visible().length, 3);
});

test('clearing the initial query restores items synchronously before the callback', t => {
  const { input, list, edit, visible } = fixture(t);
  input.value = 'pear';
  const results = [];
  filterSearch(input, list, () => results.push(visible()));
  assert.deepEqual(results, [['Red pear']]);
  edit('');
  assert.deepEqual(results[1], ['Red Apple', 'Green apple', 'Red pear']);
  assert.equal(results.length, 2);
});

test('preserves inline styles, priority, hidden attributes and stylesheet rules', t => {
  const { list, edit, visible } = fixture(t, `
    <style>.private { display: none } .row { display: flex !important }</style>
    <input><ul>
      <li class="row">A</li><li style="display:grid !important">B</li>
      <li style="display:flex">C</li><li style="display:none">D</li>
      <li hidden>E</li><li class="private">F</li>
    </ul>`);
  const displays = () => Array.from(list.children, item => [
    item.style.display, item.style.getPropertyPriority('display')
  ]);
  const before = displays();
  const destroy = filterSearch('input', 'ul');
  assert.deepEqual(displays(), before);
  edit('missing');
  assert.deepEqual(visible(), []);
  edit('');
  assert.deepEqual(displays(), before);
  assert.deepEqual(visible(), ['A', 'B', 'C']);
  edit('missing');
  destroy();
  assert.deepEqual(displays(), before);
});

test('all lists follow the first input initially and the latest edit thereafter', t => {
  const { document, edit, visible } = fixture(t, `
    <input value="red"><input value="blue">
    <ul><li>red apple</li><li>blue plum</li></ul>
    <ul><li>red berry</li><li>blue berry</li></ul>`);
  const callback = t.mock.fn();
  const destroy = filterSearch('input', 'ul', callback);
  assert.deepEqual(visible(), ['red apple', 'red berry']);
  edit('blue', document.querySelectorAll('input')[1]);
  assert.deepEqual(visible(), ['blue plum', 'blue berry']);
  edit('berry');
  assert.deepEqual(visible(), ['red berry', 'blue berry']);
  assert.equal(callback.mock.callCount(), 3);
  destroy();
  edit('apple', document.querySelectorAll('input')[1]);
  assert.equal(visible().length, 4);
});

test('missing inputs and lists yield safe cleanup functions', t => {
  const { edit } = fixture(t);
  const callback = t.mock.fn();
  for (const [input, list] of [['input', '.absent'], ['.absent', 'ul'], [null, 'ul'], ['input', null]]) {
    const destroy = filterSearch(input, list, callback);
    edit('pear');
    destroy();
  }
  assert.equal(callback.mock.callCount(), 0);
});

test('positive delays debounce rapid edits but never defer initialisation', t => {
  const { input, edit, visible } = fixture(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const callback = t.mock.fn();
  filterSearch(input, 'ul', 100, callback);
  assert.equal(callback.mock.callCount(), 1);
  edit('apple');
  t.mock.timers.tick(80);
  edit('pear');
  t.mock.timers.tick(99);
  assert.equal(visible().length, 3);
  t.mock.timers.tick(1);
  assert.deepEqual(visible(), ['Red pear']);
  assert.equal(callback.mock.callCount(), 2);
});

test('destroy cancels pending work and allows reinitialisation', t => {
  const { input, list, edit, visible } = fixture(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const callback = t.mock.fn();
  input.value = 'pear';
  const destroy = filterSearch(input, list, 50, callback);
  edit('red');
  destroy();
  destroy();
  assert.equal(visible().length, 3);
  filterSearch(input, list, 0, null);
  edit('green');
  assert.deepEqual(visible(), ['Green apple']);
  t.mock.timers.tick(100);
  assert.equal(callback.mock.callCount(), 1);
});

test('rechecks new children and releases moved items even for the same query', t => {
  const { document, list, edit, visible } = fixture(t);
  filterSearch('input', 'ul');
  edit('pear');
  const apple = list.firstElementChild;
  document.body.append(apple);
  list.insertAdjacentHTML('beforeend', '<li>Green pear</li><li>Orange</li>');
  edit('pear');
  assert.deepEqual(visible(), ['Red pear', 'Green pear', 'Red Apple']);
});

test('failed initialisation restores items and removes listeners', t => {
  const { input, list, edit, visible } = fixture(t);
  input.value = 'pear';
  const callback = t.mock.fn(() => { throw new Error('callback failed'); });
  assert.throws(() => filterSearch(input, list, callback), /callback failed/);
  edit('apple');
  assert.equal(visible().length, 3);
  assert.equal(callback.mock.callCount(), 1);
});
