(function () {
  'use strict';

  const STORAGE_KEY = 'ff-table-settings-v1';
  const state = {
    base: 16,
    includeZero: false,
    practice: false,
    row: 1,
    column: 1,
    revealed: false,
  };
  const elems = {};
  const cells = [];
  const headings = [];
  let highlightedRow;
  let highlightedColumn;
  let mouse = null;

  window.addEventListener('DOMContentLoaded', init, false);

  function init() {
    elems.table = document.getElementById('multiplication-table');
    elems.scroll = document.getElementById('table-scroll');
    elems.equation = document.getElementById('equation');
    elems.equationLabel = document.getElementById('equation-label');
    elems.comparison = document.getElementById('comparison');
    elems.reveal = document.getElementById('reveal-answer');
    elems.zero = document.getElementById('include-zero');
    elems.practice = document.getElementById('practice-mode');
    elems.bases = document.querySelectorAll('input[name="base"]');

    restoreSettings();
    elems.zero.checked = state.includeZero;
    elems.practice.checked = state.practice;
    elems.bases.forEach((input) => {
      input.checked = Number(input.value) === state.base;
      input.addEventListener('change', settingsChanged);
    });
    elems.zero.addEventListener('change', settingsChanged);
    elems.practice.addEventListener('change', settingsChanged);
    // ブラウザが設定を復元してから、表と計算式を同期する。
    window.addEventListener('pageshow', () => requestAnimationFrame(syncSettings));
    elems.reveal.addEventListener('click', toggleAnswer);
    // focusin で選択が変わる前に、同じマスをもう一度押したかを記録する。
    let pressedSelection = null;
    elems.table.addEventListener('pointerdown', (event) => {
      const button = event.target.closest('button[data-row]');
      pressedSelection = event.isPrimary && event.button === 0 && button?.getAttribute('aria-pressed') === 'true' ? button : null;
    });
    elems.table.addEventListener('pointercancel', () => {
      pressedSelection = null;
    });
    elems.table.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-row]');
      const repeat = button && pressedSelection === button && event.detail > 0;
      pressedSelection = null;
      if (button) selectCell(Number(button.dataset.row), Number(button.dataset.column));
      if (repeat) toggleAnswer();
    });
    elems.table.addEventListener('focusin', (event) => {
      const button = event.target.closest('button[data-row]');
      if (!button) return;
      if (mouse && button.matches(':focus-visible')) mouse.active = false;
      selectCell(Number(button.dataset.row), Number(button.dataset.column));
    });
    elems.table.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      const { clientX: x, clientY: y } = event;
      // スクロール後に同じ座標のイベントが届いても、キーで選んだマスを優先する。
      if (mouse?.x === x && mouse.y === y) return;
      mouse = { x, y, active: true };
      highlightUnderMouse(event.target);
    });
    document.documentElement.addEventListener('pointerleave', () => {
      mouse = null;
      highlight(state.row, state.column);
    });
    // 表の中だけでなく、ページ全体のスクロールでもマウスの下のマスが変わる。
    document.addEventListener(
      'scroll',
      () => {
        if (mouse?.active && !state.practice) highlightUnderMouse(document.elementFromPoint(mouse.x, mouse.y));
      },
      true,
    );
    renderTable();
    document.getElementById('table-app').hidden = false;
  }

  function restoreSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved || typeof saved !== 'object') return;
      if (saved.base === 10 || saved.base === 16) state.base = saved.base;
      if (typeof saved.includeZero === 'boolean') state.includeZero = saved.includeZero;
      if (typeof saved.practice === 'boolean') state.practice = saved.practice;
    } catch {
      // 保存データが壊れている場合や、保存領域を使えない場合も表を使えるようにする。
    }
  }

  function syncSettings() {
    const base = Number(document.querySelector('input[name="base"]:checked')?.value);
    if (base === state.base && elems.zero.checked === state.includeZero && elems.practice.checked === state.practice) return;
    // 表の左上を基準に、再描画前の選択マスの表示位置を保つ。
    const selected = cellAt(state.row, state.column).cell;
    const left = selected.offsetLeft - elems.scroll.scrollLeft;
    const top = selected.offsetTop - elems.scroll.scrollTop;
    const inView = left >= selected.parentElement.cells[0].offsetWidth && left + selected.offsetWidth <= elems.scroll.clientWidth;
    if (base === 10 || base === 16) state.base = base;
    state.includeZero = elems.zero.checked;
    const first = state.includeZero ? 0 : 1;
    if (state.row < first || state.column < first || state.practice !== elems.practice.checked) state.revealed = false;
    state.row = Math.max(first, state.row);
    state.column = Math.max(first, state.column);
    state.practice = elems.practice.checked;
    renderTable();
    const current = cellAt(state.row, state.column).cell;
    // 0の段を外すと列幅が広がるため、両端では行見出しと右端の間に収める。
    const minLeft = current.parentElement.cells[0].offsetWidth;
    const maxLeft = elems.scroll.clientWidth - current.offsetWidth;
    elems.scroll.scrollLeft = current.offsetLeft - (inView ? Math.max(minLeft, Math.min(maxLeft, left)) : left);
    elems.scroll.scrollTop = current.offsetTop - top;
  }

  function settingsChanged() {
    syncSettings();
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          base: state.base,
          includeZero: state.includeZero,
          practice: state.practice,
        }),
      );
    } catch {
      // 保存できなくても、このページ内での設定変更は反映する。
    }
  }

  function format(value, base = state.base) {
    return value.toString(base).toUpperCase();
  }

  function equation(row, column, base, showAnswer) {
    return `${format(row, base)} × ${format(column, base)} = ${showAnswer ? format(row * column, base) : '?'}`;
  }

  function renderTable() {
    const first = state.includeZero ? 0 : 1;
    const fragment = document.createDocumentFragment();
    const caption = document.createElement('caption');
    caption.className = 'visually-hidden';
    caption.textContent = `${state.base}進数の掛け算表`;
    fragment.appendChild(caption);
    cells.length = 0;
    headings.length = 0;
    highlightedRow = null;

    const head = document.createElement('thead');
    const headerRow = document.createElement('tr');
    const corner = document.createElement('th');
    corner.textContent = '×';
    corner.setAttribute('scope', 'col');
    corner.setAttribute('aria-label', '行かける列');
    corner.className = 'corner';
    headerRow.appendChild(corner);
    for (let column = first; column <= 15; column++) {
      headerRow.appendChild(createHeading(column, 'col'));
    }
    head.appendChild(headerRow);
    fragment.appendChild(head);

    const body = document.createElement('tbody');
    for (let row = first; row <= 15; row++) {
      const tr = document.createElement('tr');
      tr.appendChild(createHeading(row, 'row'));
      for (let column = first; column <= 15; column++) {
        const cell = document.createElement('td');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.row = row;
        button.dataset.column = column;
        button.className = 'cell-button';
        button.setAttribute('aria-describedby', 'keyboard-help');
        button.tabIndex = -1;
        cell.classList.toggle('is-square', row === column);
        cell.classList.toggle('group-end-column', column % 5 === 0 && column !== 15);
        cell.classList.toggle('group-end-row', row % 5 === 0 && row !== 15);
        cell.appendChild(button);
        tr.appendChild(cell);
        cells.push({ row, column, cell, button });
      }
      body.appendChild(tr);
    }
    fragment.appendChild(body);
    elems.table.replaceChildren(fragment);
    elems.table.classList.toggle('practice-mode', state.practice);
    const range = `${format(first)}〜${format(15)}の掛け算`;
    document.getElementById('table-description').textContent = range;
    document.querySelector('.subtitle').textContent = caption.textContent;
    document.querySelector('.intro').textContent = `九九の、その先へ。${range}を見て・選んで・覚える。`;
    document.getElementById('practice-help').hidden = !state.practice;
    elems.reveal.hidden = !state.practice;
    for (const cell of cells) updateCell(cell);
    updateAnswerButton();
    highlight(state.row, state.column);
  }

  function createHeading(value, scope) {
    const th = document.createElement('th');
    th.scope = scope;
    th.textContent = format(value);
    const axis = scope === 'row' ? 'row' : 'column';
    th.classList.toggle(`group-end-${axis}`, value % 5 === 0 && value !== 15);
    headings.push({ th, value, axis });
    return th;
  }

  function cellAt(row, column) {
    const first = state.includeZero ? 0 : 1;
    return cells[(row - first) * (16 - first) + column - first];
  }

  function updateCell({ row, column, button, cell }) {
    const selected = row === state.row && column === state.column;
    const visible = !state.practice || (selected && state.revealed);
    button.textContent = visible ? format(row * column) : '?';
    button.setAttribute('aria-label', `${state.base}進数：${equation(row, column, state.base, visible)}`);
    button.setAttribute('aria-pressed', String(selected));
    button.tabIndex = selected ? 0 : -1;
    cell.classList.toggle('is-selected', selected);
  }

  function updateAnswerButton() {
    elems.reveal.textContent = state.revealed ? '答えを隠す' : '答えを見る';
    elems.reveal.setAttribute('aria-expanded', String(state.revealed));
  }

  function highlight(row, column) {
    if (row === highlightedRow && column === highlightedColumn) return;
    highlightedRow = row;
    highlightedColumn = column;
    for (const item of cells) {
      item.cell.classList.toggle('is-crosshair', item.row === row || item.column === column);
      item.cell.classList.toggle('is-current', item.row === row && item.column === column);
    }
    for (const { th, value, axis } of headings) {
      th.classList.toggle('is-highlighted', value === (axis === 'row' ? row : column));
    }
    const visible = !state.practice || state.revealed;
    elems.equationLabel.textContent = `${state.base}進数${state.practice ? ' · 暗記モード' : ''}`;
    elems.equation.textContent = equation(row, column, state.base, visible);
    const alternateBase = state.base === 16 ? 10 : 16;
    elems.comparison.textContent = visible
      ? `${alternateBase}進数：${equation(row, column, alternateBase, true)}`
      : '答えを考えてから、確認してみましょう。';
  }

  function highlightUnderMouse(target) {
    if (state.practice) return;
    const button = target?.closest('button[data-row]');
    if (button) highlight(Number(button.dataset.row), Number(button.dataset.column));
    else highlight(state.row, state.column);
  }

  function selectCell(row, column) {
    if (row === state.row && column === state.column) {
      highlight(row, column);
      return;
    }
    const previous = cellAt(state.row, state.column);
    state.revealed = false;
    state.row = row;
    state.column = column;
    updateCell(previous);
    updateCell(cellAt(row, column));
    updateAnswerButton();
    highlight(row, column);
  }

  function toggleAnswer() {
    if (!state.practice) return;
    state.revealed = !state.revealed;
    updateCell(cellAt(state.row, state.column));
    updateAnswerButton();
    highlightedRow = null;
    highlight(state.row, state.column);
  }

  function onKeyDown(event) {
    const button = event.target.closest('button[data-row]');
    if (!button || event.altKey || event.metaKey) return;
    let row = Number(button.dataset.row);
    let column = Number(button.dataset.column);
    const first = state.includeZero ? 0 : 1;
    switch (event.key) {
      case 'ArrowUp':
        row--;
        break;
      case 'ArrowDown':
        row++;
        break;
      case 'ArrowLeft':
        column--;
        break;
      case 'ArrowRight':
        column++;
        break;
      case 'Home':
        column = first;
        if (event.ctrlKey) row = first;
        break;
      case 'End':
        column = 15;
        if (event.ctrlKey) row = 15;
        break;
      case 'Enter':
      case ' ':
        if (!state.practice) return;
        event.preventDefault();
        if (!event.repeat) toggleAnswer();
        return;
      default:
        return;
    }
    event.preventDefault();
    if (mouse) mouse.active = false;
    row = Math.max(first, Math.min(15, row));
    column = Math.max(first, Math.min(15, column));
    const target = cellAt(row, column).button;
    if (target === button) highlight(row, column);
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
})();
