(() => {
  'use strict';

  const columns = [
    ['name', '作者'], ['nameZh', '中文名'],
    ['total', '共同發表', 'number'], ['international', '國際期刊', 'number'],
    ['chinese', '中文期刊', 'number'], ['conference', '研討會', 'number'],
    ['patents', '專利件數', 'number'],
    ['affiliation', '單位', 'units'], ['affiliationZh', '中文單位', 'units'],
    ['orcid', 'ORCID', 'link'], ['googleScholar', 'Google Scholar', 'link'],
    ['researchGate', 'ResearchGate', 'link'], ['webOfScience', 'WOS', 'link'],
    ['scopus', 'Scopus', 'link'], ['openAlex', 'OpenAlex', 'link'],
    ['linkedin', 'LinkedIn', 'link'], ['grbProjects', 'GRB Projects', 'link'],
    ['cguPure', 'CGU Pure', 'link'], ['email', 'Email'], ['telephone', '電話'],
    ['status', '狀態'], ['lastVerified', '最後核對日期']
  ].map(([key, label, type]) => ({key, label, type}));
  const fields = columns.filter(c => c.type !== 'number');
  const collator = new Intl.Collator('zh-Hant-TW', {numeric: true, sensitivity: 'base'});

  function makeRow(author, counts) {
    const links = author.links || {};
    const units = author.affiliations?.length ? author.affiliations : [author.affiliation || ''];
    const translations = units.map((_, i) => author.affiliationsZh?.[i] || (i === 0 ? author.affiliationZh : '') || '');
    const row = {
      id: author.id, name: author.displayName || author.name, nameZh: author.nameZh || '',
      aliases: [author.name, author.displayName, author.nameZh, ...(author.aliases || [])],
      total: counts.total, international: counts.international, chinese: counts.chinese,
      conference: counts.conference, patents: counts.documents.size,
      affiliation: units.join('\n'), affiliationZh: translations.join('\n'),
      email: (author.email || []).map(item => typeof item === 'string' ? item : item.address).filter(Boolean).join('\n'),
      telephone: author.telephone?.display || (typeof author.telephone === 'string' ? author.telephone : ''),
      status: author.status || '', lastVerified: author.lastVerified || ''
    };
    for (const {key, type} of columns) {
      if (type === 'link') row[key] = links[key]?.trim() || '';
    }
    if (!row.orcid && author.orcid) row.orcid = 'https://orcid.org/' + author.orcid;
    return row;
  }

  const blank = value => !String(value).trim();
  const missing = (row, key) => String(row[key]).split('\n').some(blank);
  const optionValue = (row, column) => {
    const value = row[column.key];
    if (blank(value)) return '';
    if (column.type === 'link') return '有連結';
    return value;
  };

  function compare(a, b, direction) {
    if (blank(a) !== blank(b)) return blank(a) ? 1 : -1;
    const result = typeof a === 'number' ? a - b : collator.compare(a, b);
    return direction === 'asc' ? result : -result;
  }

  function csvText(rows) {
    const quote = value => {
      let text = String(value);
      if (/^\s*[=+@-]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const lines = [columns.map(c => c.label), ...rows.map(row => columns.map(c => row[c.key]))];
    return '\uFEFF' + lines.map(line => line.map(quote).join(',')).join('\r\n') + '\r\n';
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = {columns, makeRow, compare, missing, csvText};
    return;
  }

  const el = id => document.getElementById(id);
  const table = el('authorTable'), menu = el('columnMenu');
  const search = el('authorSearch'), pending = el('pendingOnly'), gap = el('missingField');
  const filters = new Map();
  const buttons = new Map();
  let rows, visible, active, choices;
  let sort = {key: 'total', direction: 'desc'};

  function cell(row, col) {
    const value = row[col.key];
    const dash = '<span class="missing" aria-label="缺少資料">—</span>';
    if (blank(value)) return dash;
    if (col.key === 'name') return window.AuthorCards.renderPerson(row.id, value);
    if (col.type === 'link') {
      if (!/^https?:\/\//i.test(value)) return esc(value);
      return `<a class="profile-link" href="${esc(value)}" target="_blank" rel="noopener noreferrer" title="${esc(value)}" aria-label="${esc(row.name + ' ' + col.label)}">✓</a>`;
    }
    if (col.key === 'status') return `<span class="record-status" data-status="${esc(value)}">${esc(value)}</span>`;
    if (col.type === 'units') {
      const names = value.split('\n');
      if (names.length > 1) {
        const filled = names.filter(Boolean).length;
        return `<details><summary>${filled === names.length ? filled : filled + '/' + names.length} 個單位</summary>
          <ol>${names.map(name => `<li>${name ? esc(name) : dash}</li>`).join('')}</ol></details>`;
      }
    }
    return esc(value);
  }

  function matches(row, except) {
    const query = window.PublicationAuthors.normalizeName(search.value);
    if (query && !row.aliases.some(name => window.PublicationAuthors.normalizeName(name).includes(query))) return false;
    if (pending.checked && row.status !== 'pending') return false;
    if (gap.value && !missing(row, gap.value)) return false;
    for (const [column, selected] of filters) {
      if (column !== except && !selected.has(optionValue(row, column))) return false;
    }
    return true;
  }

  function render() {
    visible = rows.filter(row => matches(row)).sort((a,b) =>
      compare(a[sort.key], b[sort.key], sort.direction) || collator.compare(a.name, b.name) || collator.compare(a.id,b.id));
    for (const [col, button] of buttons) {
      const sorted = sort.key === col.key;
      const direction = sort.direction === 'asc' ? 'ascending' : 'descending';
      button.parentElement.setAttribute('aria-sort', sorted ? direction : 'none');
      button.classList.toggle('filtered', filters.has(col));
      button.querySelector('span').textContent = sorted ? (sort.direction === 'asc' ? '↑' : '↓') : '▾';
    }
    el('activeFilters').replaceChildren();
    for (const [col, selected] of filters) {
      const chip = document.createElement('button');
      const values = [...selected].map(v => v === '' ? '空白' : v);
      chip.textContent = col.label + ' · ' + (values.length === 1 ? values[0] : values.length + ' 項') + ' ×';
      chip.title = '移除篩選 · ' + values.join('、');
      chip.onclick = () => { filters.delete(col); render(); };
      el('activeFilters').append(chip);
    }
    el('rowCount').textContent = `顯示 ${visible.length} / ${rows.length} 位作者（不含本人）`;
    el('emptyResults').hidden = visible.length !== 0;
    el('exportCsv').disabled = !visible.length;
    table.tBodies[0].innerHTML = visible.map(row =>
      `<tr data-id="${esc(row.id)}">${columns.map(col =>
        `<td data-field="${col.key}" class="${col.type || ''}">${cell(row,col)}</td>`).join('')}</tr>`
    ).join('');
    table.parentElement.scrollTop = 0;
  }

  function closeMenu(returnFocus = false) {
    if (!active) return;
    const button = buttons.get(active);
    button.setAttribute('aria-expanded','false');
    menu.hidden = true;
    active = null;
    if (returnFocus) button.focus({preventScroll:true});
  }

  function positionMenu() {
    if (!active) return;
    const r = buttons.get(active).getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8));
    const above = r.top - menu.offsetHeight - 4;
    const limit = innerHeight - menu.offsetHeight - 8;
    const top = r.bottom + 4 > limit && above >= 8 ? above : r.bottom + 4;
    menu.style.left = left + 'px';
    menu.style.top = Math.max(8, Math.min(top, limit)) + 'px';
  }

  function updateSelection() {
    const shown = choices.filter(c => !c.label.hidden);
    const selected = shown.filter(c => c.input.checked).length;
    el('selectAll').checked = !!selected && selected === shown.length;
    el('selectAll').indeterminate = selected > 0 && selected < shown.length;
    el('applyColumn').disabled = !selected;
  }

  function openMenu(column) {
    const toggle = active === column;
    closeMenu();
    if (toggle) return;
    active = column;
    buttons.get(column).setAttribute('aria-expanded','true');
    el('menuTitle').textContent = column.label;
    el('clearColumn').disabled = !filters.has(column);
    el('valueSearch').value = '';
    const totals = new Map();
    for (const row of rows.filter(row => matches(row, column))) {
      const value = optionValue(row, column);
      totals.set(value, (totals.get(value) || 0) + 1);
    }
    const selected = filters.get(column);
    choices = [...totals.keys()].sort((a,b) => compare(a,b,'asc')).map(value => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !selected || selected.has(value);
      const text = value === '' ? '（空白）' : String(value);
      const count = document.createElement('small');
      count.textContent = totals.get(value);
      label.append(input, text, count);
      return {value, text, label, input};
    });
    el('valueOptions').replaceChildren(...choices.map(c => c.label));
    el('valueOptions').scrollTop = 0;
    updateSelection();
    menu.hidden = false;
    positionMenu();
    menu.querySelector('[data-sort]').focus({preventScroll:true});
  }

  function initMenu() {
    for (const column of columns) {
      const th = document.createElement('th');
      th.scope = 'col';
      const button = document.createElement('button');
      button.setAttribute('aria-haspopup','dialog');
      button.setAttribute('aria-expanded','false');
      button.setAttribute('aria-controls','columnMenu');
      button.innerHTML = column.label + ' <span aria-hidden="true"></span>';
      button.onclick = () => openMenu(column);
      buttons.set(column,button);
      th.append(button);
      table.tHead.rows[0].append(th);
    }
    menu.querySelectorAll('[data-sort]').forEach(button => {
      button.onclick = () => {
        sort = {key:active.key, direction:button.dataset.sort};
        closeMenu(true);
        render();
      };
    });
    el('valueSearch').oninput = event => {
      const q = event.target.value.trim().toLowerCase();
      for (const c of choices) c.label.hidden = !c.text.toLowerCase().includes(q);
      updateSelection();
      positionMenu();
    };
    el('valueOptions').onchange = updateSelection;
    el('selectAll').onchange = event => {
      for (const c of choices) if (!c.label.hidden) c.input.checked = event.target.checked;
      updateSelection();
    };
    el('applyColumn').onclick = () => {
      const selected = choices.filter(c => !c.label.hidden && c.input.checked).map(c => c.value);
      if (selected.length === choices.length) filters.delete(active);
      else filters.set(active, new Set(selected));
      closeMenu(true);
      render();
    };
    el('clearColumn').onclick = () => { filters.delete(active); closeMenu(true); render(); };
    el('cancelColumn').onclick = () => closeMenu(true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(true); });
    document.addEventListener('pointerdown', event => {
      if (active && !menu.contains(event.target) && !buttons.get(active).contains(event.target)) closeMenu();
    });
    document.addEventListener('focusin', event => {
      if (active && !menu.contains(event.target) && !buttons.get(active).contains(event.target)) closeMenu();
    });
    window.addEventListener('resize', positionMenu);
    window.addEventListener('scroll', positionMenu);
    table.parentElement.addEventListener('scroll', positionMenu);
  }

  function start({authors, counts, complete}) {
    if (!complete) throw new Error('Incomplete author data');
    const all = authors.map(a => makeRow(a, counts.get(a.id)));
    rows = all.filter(row => row.id !== window.PublicationAuthors.ownerId);
    document.querySelector('.coverage').open = !window.matchMedia('(max-width:720px)').matches;
    el('coverageScope').textContent = `全庫 ${all.length} 人，含本人`;
    el('coverageGrid').innerHTML = fields.map(({key,label}) => {
      const filled = all.filter(row => !blank(row[key])).length;
      const percent = (100 * filled / all.length).toFixed(1);
      gap.add(new Option(label,key));
      return `<div><span>${label}</span><b>${filled}/${all.length}</b><small>${percent}%</small>
        <progress aria-label="${label}" max="${all.length}" value="${filled}"></progress></div>`;
    }).join('');
    initMenu();
    search.oninput = pending.onchange = gap.onchange = render;
    el('resetFilters').onclick = () => {
      search.value = gap.value = '';
      pending.checked = false;
      filters.clear();
      sort = {key:'total',direction:'desc'};
      table.parentElement.scrollLeft = 0;
      render();
    };
    el('exportCsv').onclick = () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([csvText(visible)], {type:'text/csv;charset=utf-8'}));
      link.download = 'authors.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    };
    render();
    el('loadStatus').hidden = true;
    el('directory').hidden = false;
  }

  window.AuthorCards.ready.then(start).catch(error => {
    console.error(error);
    el('loadStatus').textContent = '作者、論文或專利資料載入不完整，請重新整理。';
  });
})();
