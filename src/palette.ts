import { $ } from './dom.ts';

export interface PaletteItem { title: string; detail: string; keywords?: string; select: () => void }

/** Every term must start a word in the (lower-case) haystack, so "th" finds "the challenges" but not "python". */
export function matches(haystack: string, query: string): boolean {
  const words = ` ${haystack.replace(/[^\p{L}\d+]+/gu, ' ')}`;
  return query.trim().toLowerCase().split(/\s+/).every(term => words.includes(` ${term}`));
}

/**
 * Ctrl/Cmd K palette. Rows are built once; filtering only toggles `hidden`,
 * and focus stays in the search box (aria-activedescendant combobox pattern).
 */
export function createPalette(dialog: HTMLDialogElement, items: readonly PaletteItem[], canOpen: () => boolean) {
  const search = $<HTMLInputElement>('#palette-search', dialog);
  const list = $('#palette-results', dialog);
  const empty = $('#palette-empty', dialog);
  const haystacks = items.map(item => `${item.title} ${item.detail} ${item.keywords ?? ''}`.toLowerCase());
  const rows = items.map((item, index) => {
    const row = document.createElement('li');
    row.className = 'palette-result';
    row.id = `palette-option-${index}`;
    row.dataset.index = String(index);
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', 'false');
    const title = row.appendChild(document.createElement('span'));
    title.textContent = item.title;
    const detail = row.appendChild(document.createElement('small'));
    detail.textContent = item.detail;
    return row;
  });
  list.append(...rows);

  let visible: number[] = [];
  let position = 0;
  let active: HTMLElement | undefined;

  function highlight(next: number, scroll = true) {
    position = next;
    const row = rows[visible[next] ?? -1];
    if (row === active) return;
    active?.setAttribute('aria-selected', 'false');
    active = row;
    if (!row) { search.removeAttribute('aria-activedescendant'); return; }
    row.setAttribute('aria-selected', 'true');
    search.setAttribute('aria-activedescendant', row.id);
    if (scroll) row.scrollIntoView({ block: 'nearest' });
  }

  function filter() {
    visible = [];
    rows.forEach((row, index) => {
      const show = matches(haystacks[index]!, search.value);
      row.hidden = !show;
      if (show) visible.push(index);
    });
    empty.hidden = visible.length > 0;
    highlight(0);
  }

  function choose(at = position) {
    const item = items[visible[at] ?? -1];
    if (!item) return;
    dialog.close();
    item.select();
  }

  function open() {
    if (dialog.open || !canOpen()) return;
    search.value = '';
    dialog.showModal();
    filter();
    search.focus();
  }

  function close() { if (dialog.open) dialog.close(); }

  const rowPosition = (target: EventTarget | null) => {
    const row = target instanceof Element ? target.closest<HTMLElement>('[role="option"]') : null;
    return row ? visible.indexOf(Number(row.dataset.index)) : -1;
  };

  search.addEventListener('input', filter);
  search.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (visible.length) highlight((position + (event.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose();
    } else if (event.key === 'Escape') {
      // A search field would spend the first Escape on clearing itself.
      event.preventDefault();
      close();
    }
  });
  list.addEventListener('click', event => { const at = rowPosition(event.target); if (at >= 0) choose(at); });
  list.addEventListener('pointermove', event => { const at = rowPosition(event.target); if (at >= 0 && at !== position) highlight(at, false); });
  // The panel fills the dialog, so a click that lands on the dialog itself came from the backdrop.
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });

  return {
    open,
    close,
    toggle() { if (dialog.open) close(); else open(); },
    get isOpen() { return dialog.open; },
  };
}
