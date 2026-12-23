function resolve(target) {
  if (typeof target === 'string') return Array.from(document.querySelectorAll(target));
  return target?.nodeType === 1 ? [target] : [];
}

/**
 * Filter the direct children of each list. The most recently edited input wins.
 * @param {string|HTMLInputElement|HTMLTextAreaElement} input
 * @param {string|Element} list
 * @param {{match?: 'and'|'or', delay?: number, callback?: Function}|number|Function} [options]
 *   Matching options, a debounce delay in milliseconds, or the callback.
 * @param {Function} [onUpdate] Callback following a positional delay.
 * @returns {Function} Remove the listeners and restore filtered items.
 */
export default function filterSearch(input, list, options = 0, onUpdate) {
  const inputs = resolve(input).filter(field => typeof field.value === 'string');
  const lists = new Set(resolve(list));
  if (!inputs.length || !lists.size) return () => {};

  if (typeof options === 'function') {
    options = { callback: options };
  } else if (options === null || typeof options !== 'object') {
    options = { delay: options, callback: onUpdate };
  }
  const { match = 'and', delay = 0, callback } = options;

  const hidden = new Map();
  const forms = new Set(inputs.map(field => field.form).filter(Boolean));
  let active = inputs[0];
  let timer;
  let resetTimer;

  function hasHideStyle(item) {
    return item.style.display === 'none' &&
      item.style.getPropertyPriority('display') === 'important';
  }

  function restore(item) {
    const previous = hidden.get(item);
    if (!previous) return;
    // The page may have replaced our declaration while the item was filtered.
    if (hasHideStyle(item)) {
      item.style.setProperty('display', previous.value, previous.priority);
    }
    hidden.delete(item);
  }

  function apply(value) {
    const terms = value.toLowerCase().match(/\S+/g) || [];

    // Release items that have moved outside the filtered lists.
    for (const item of hidden.keys()) {
      if (!lists.has(item.parentElement)) restore(item);
    }

    for (const container of lists) {
      for (const item of container.children) {
        const text = terms.length ? item.textContent.toLowerCase() : '';
        const matches = !terms.length || (match === 'or'
          ? terms.some(term => text.includes(term))
          : terms.every(term => text.includes(term)));
        if (matches) {
          restore(item);
        } else if (!hasHideStyle(item)) {
          hidden.set(item, {
            value: item.style.display,
            priority: item.style.getPropertyPriority('display')
          });
          item.style.setProperty('display', 'none', 'important');
        }
      }
    }

    if (typeof callback === 'function') callback();
  }

  function cancelPending() {
    clearTimeout(timer);
    clearTimeout(resetTimer);
  }

  function refresh() {
    cancelPending();
    apply(active.value);
  }

  function onInput(event) {
    active = event.currentTarget;
    cancelPending();
    if (delay > 0) timer = setTimeout(refresh, delay);
    else apply(active.value);
  }

  function onReset(event) {
    if (event.target !== active.form) return;
    // The browser restores defaults after dispatching the cancellable reset event.
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      if (!event.defaultPrevented) refresh();
    }, 0);
  }

  function destroy() {
    cancelPending();
    for (const field of inputs) field.removeEventListener('input', onInput);
    for (const form of forms) form.removeEventListener('reset', onReset);
    for (const item of hidden.keys()) restore(item);
  }

  for (const field of inputs) field.addEventListener('input', onInput);
  for (const form of forms) form.addEventListener('reset', onReset);
  try {
    apply(active.value);
  } catch (error) {
    destroy();
    throw error;
  }
  return destroy;
}
