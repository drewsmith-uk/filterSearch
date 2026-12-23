function resolve(target) {
  if (typeof target === 'string') return Array.from(document.querySelectorAll(target));
  return target?.nodeType === 1 ? [target] : [];
}

/**
 * Filter the direct children of each list. The most recently edited input wins.
 * @param {string|HTMLInputElement|HTMLTextAreaElement} input
 * @param {string|Element} list
 * @param {number|Function} [delay] Debounce time in milliseconds, or the callback.
 * @param {Function} [callback] Called after each pass, including initialisation.
 * @returns {Function} Remove the listeners and restore filtered items.
 */
export default function filterSearch(input, list, delay = 0, callback) {
  const inputs = resolve(input).filter(field => typeof field.value === 'string');
  const lists = new Set(resolve(list));
  if (!inputs.length || !lists.size) return () => {};

  if (typeof delay === 'function') {
    callback = delay;
    delay = 0;
  }

  const hidden = new Map();
  let timer;

  function restore(item) {
    const previous = hidden.get(item);
    if (!previous) return;
    item.style.setProperty('display', previous.value, previous.priority);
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
        if (terms.every(term => text.includes(term))) {
          restore(item);
        } else if (item.style.display !== 'none') {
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

  function onInput(event) {
    const field = event.currentTarget;
    if (delay > 0) {
      clearTimeout(timer);
      timer = setTimeout(() => apply(field.value), delay);
    } else {
      apply(field.value);
    }
  }

  function destroy() {
    clearTimeout(timer);
    for (const field of inputs) field.removeEventListener('input', onInput);
    for (const item of hidden.keys()) restore(item);
  }

  for (const field of inputs) field.addEventListener('input', onInput);
  try {
    apply(inputs[0].value);
  } catch (error) {
    destroy();
    throw error;
  }
  return destroy;
}
