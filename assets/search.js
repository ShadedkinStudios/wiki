(() => {
  const root = document.querySelector('.search');
  const input = document.getElementById('wiki-search');
  const panel = document.getElementById('search-panel');
  const results = document.getElementById('search-results');
  const status = document.getElementById('search-status');
  const normalize = value => value.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const entries = window.wikiSearchIndex?.map(entry => ({
    ...entry,
    heading: normalize(entry.title),
    text: normalize(`${entry.title} ${entry.summary} ${entry.body ?? ''}`)
  }));
  if (!entries) return;
  root.hidden = false;

  function update() {
    const query = normalize(input.value);
    results.replaceChildren();
    panel.hidden = query.length < 2;
    if (panel.hidden) return;

    const terms = query.split(' ');
    const matches = entries.filter(entry => entry.exactName ? entry.heading === query : terms.every(term => entry.text.includes(term)));
    const score = entry => Number(entry.heading === query) * 100 + Number(entry.heading.includes(query)) * 10 +
      terms.filter(term => entry.heading.includes(term)).length;
    matches.sort((first, second) => score(second) - score(first));
    const visible = matches.slice(0, 8);
    status.textContent = matches.length > visible.length ? `Showing ${visible.length} of ${matches.length} results` :
      `${matches.length === 0 ? 'No' : matches.length} ${matches.length === 1 ? 'result' : 'results'}`;

    for (const match of visible) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const subtitle = document.createElement('span');
      link.href = match.url;
      link.textContent = match.title;
      subtitle.textContent = match.summary;
      link.append(subtitle);
      item.append(link);
      results.append(item);
    }
  }

  input.addEventListener('input', update);
  input.addEventListener('focus', update);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !panel.hidden && results.firstElementChild) {
      results.querySelector('a').click();
    }
    if (event.key === 'ArrowDown' && !panel.hidden && results.firstElementChild) {
      event.preventDefault();
      results.querySelector('a').focus();
    }
  });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.preventDefault();
    input.focus();
    panel.hidden = true;
  });
  root.addEventListener('focusout', event => {
    if (!root.contains(event.relatedTarget)) panel.hidden = true;
  });
  results.addEventListener('click', event => {
    if (event.target.closest('a')) panel.hidden = true;
  });
  document.addEventListener('pointerdown', event => {
    if (!root.contains(event.target)) panel.hidden = true;
  });
  document.addEventListener('keydown', event => {
    if (event.key === '/' && !event.altKey && !event.ctrlKey && !event.metaKey &&
        !event.target.closest('input, textarea, select, [contenteditable]')) {
      event.preventDefault();
      input.focus();
    }
  });

  const filter = document.getElementById('page-filter');
  if (!filter) return;
  const filterPanel = filter.closest('.page-filter');
  const filterStatus = filterPanel.querySelector('[role="status"]');
  const records = [...document.querySelectorAll('#reference-records > section')].map(element => ({
    element, text: normalize(element.textContent)
  }));

  function filterRecords() {
    const terms = normalize(filter.value).split(' ');
    let count = 0;
    for (const record of records) {
      record.element.hidden = !terms.every(term => record.text.includes(term));
      if (!record.element.hidden) count++;
    }
    filterStatus.textContent = `${count} ${count === 1 ? 'entry' : 'entries'}`;
  }

  filterPanel.hidden = false;
  filter.addEventListener('input', filterRecords);
  window.addEventListener('hashchange', () => {
    const target = document.getElementById(window.location.hash.slice(1));
    if (!target?.hidden) return;
    filter.value = '';
    filterRecords();
    target.scrollIntoView();
  });
  filterRecords();
})();
