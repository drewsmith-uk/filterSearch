# filterSearch

Filter a list as you type. Each item must contain **every** search term, in any order.
Matching ignores case and uses the text of each direct child, including nested text.
No runtime dependencies.

## Quick start

With the [source](src/filterSearch.mjs) on your web server, use a native browser module.

```html
<input type="search" id="search" aria-label="Search fruit">
<ul id="fruit">
  <li>Red apple</li>
  <li>Green apple</li>
  <li>Red pear</li>
</ul>

<script type="module">
  import filterSearch from './src/filterSearch.mjs';
  filterSearch('#search', '#fruit');
</script>
```

Typing `apple RED` leaves only **Red apple**. Clear the field to restore the list.

## Installation

Install directly from GitHub using a current Node.js 22 or 24 release and npm.
Allow npm to run the package's `prepare` script to build the CommonJS and classic browser bundle.

```sh
npm install github:drewsmith-uk/filterSearch
```

With a bundler, use the default ES module export.

```js
import filterSearch from 'filtersearch';
filterSearch('#search', '#fruit');
```

CommonJS consumers can use `const filterSearch = require('filtersearch')`.
For a classic browser script, copy `dist/filterSearch.js` from the installed package
to your web directory. Load it after your markup.

```html
<script src="./filterSearch.js"></script>
<script>
  filterSearch('#search', '#fruit');
</script>
```

The same file registers an anonymous module when loaded through AMD.

## API

```js
const destroy = filterSearch(input, list, delay, callback);
```

- **input** accepts a CSS selector or an input or textarea element. The first matched field supplies the initial query. The most recently edited field controls the results. Fields keep their own values.
- **list** accepts a CSS selector or a container element. All matching containers are filtered. The library resolves selectors once and reads the current children on each pass.
- **delay** is optional. A positive number waits that many milliseconds after the latest input event. With zero or no delay, the update is synchronous.
- **callback** is optional. It receives no arguments and runs once after each completed pass across all lists, including immediately on initialisation. Pass it as the third argument to omit the delay.

```js
const input = document.querySelector('#search');
const list = document.querySelector('#fruit');

const destroy = filterSearch(input, list, 200, () => {
  console.log('Results updated');
});

// Call destroy() when removing or reinitialising the component.
```

Other valid calls include `filterSearch(input, list, 200)` and `filterSearch(input, list, onUpdate)`.
Use one active filter per list. Calling `destroy()` removes its listeners, cancels pending work and restores the display styles it changed. It is safe to call repeatedly.

Whitespace separates terms. An empty or whitespace-only query removes filtering.
Items already hidden by the page stay hidden. If either selector matches nothing, the call returns a harmless cleanup function and skips the callback. Invalid CSS selectors throw the browser's syntax error.

### Form resets

Resetting the form containing the most recently edited field restores the results for
that field's default value. This runs on the next event loop turn, after the browser
resets the field, and replaces any pending search. Cancelling the reset leaves the
search unchanged.

### Updating the list

After changing the field programmatically or adding, removing or replacing items,
dispatch an input event to refresh the results. The next pass also releases references
to filtered items that have left the list.

```js
input.dispatchEvent(new Event('input'));
```

To hide non-matches, filterSearch temporarily sets inline `display: none !important`.
If your page replaces that declaration, clearing the search or calling `destroy()`
preserves the newer value. An identical inline declaration is indistinguishable
from the one filterSearch applied.

## Migrating from 1.x

Remove `jquery.filtersearch` and install the new package using the instructions above.
Replace `$('#search').filterSearch('#fruit', 200, onUpdate)` with
`filterSearch('#search', '#fruit', 200, onUpdate)`. Save the returned cleanup function
if you previously relied on jQuery to manage event handlers. Use the native `input`
event for manual updates. jQuery is no longer required.

## Development

Use a current Node.js 22 or 24 release. Run `npm ci` to install development dependencies and
build the classic script. Open [demo/index.html](demo/index.html) locally to try it.
Run `npm test` to rebuild and run the suite, or `npm run build` to rebuild only.

## Licence

[ISC](LICENSE)
