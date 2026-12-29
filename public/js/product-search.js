(function () {
  const wrap = document.querySelector('[data-product-search]');
  if (!wrap) return;
  const input = wrap.querySelector('input');
  const list = wrap.querySelector('[role="listbox"]');
  let timer;
  let request;
  let active = -1;
  let items = [];

  function close() {
    list.hidden = true;
    list.replaceChildren();
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
    items = [];
  }

  function cancel() {
    clearTimeout(timer);
    if (request) request.abort();
  }

  function choose(index) {
    if (items[index]) window.location.assign('/produit/' + encodeURIComponent(items[index].slug));
  }

  function highlight(index) {
    active = index;
    Array.from(list.children).forEach((option, i) => {
      option.setAttribute('aria-selected', String(i === active));
    });
    input.setAttribute('aria-activedescendant', list.children[active].id);
  }

  input.addEventListener('input', function () {
    cancel();
    close();
    const q = input.value.trim();
    if (!q) return;
    timer = setTimeout(async function () {
      request = new AbortController();
      try {
        const response = await fetch('/api/suggestions?q=' + encodeURIComponent(q), { signal: request.signal });
        if (!response.ok) return;
        const data = await response.json();
        if (input.value.trim() !== q || document.activeElement !== input) return;
        items = Array.isArray(data.items) ? data.items : [];
        if (!items.length) return;
        items.forEach((item, index) => {
          const option = document.createElement('li');
          option.id = 'product-option-' + index;
          option.setAttribute('role', 'option');
          option.setAttribute('aria-selected', 'false');
          option.textContent = item.name;
          option.addEventListener('mousedown', (event) => event.preventDefault());
          option.addEventListener('click', () => choose(index));
          list.appendChild(option);
        });
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
      } catch (error) {
        if (error.name !== 'AbortError') close();
      }
    }, 250);
  });

  input.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') { cancel(); close(); return; }
    if (list.hidden || !items.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      highlight(active < 0 ? (step > 0 ? 0 : items.length - 1) : (active + step + items.length) % items.length);
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      choose(active);
    }
  });
  input.addEventListener('blur', function () { cancel(); close(); });
})();
