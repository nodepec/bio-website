import { $ } from './dom.ts';

/**
 * The top bar's menu. Where the bar is too narrow for every page name, they fold into a list under a "menu" button.
 * The stylesheet folds them only once this has run, so without it the names wrap and stay in reach.
 */
export function createNav() {
  const bar = $('.bar');
  const list = $('#site-nav');
  const toggle = $<HTMLButtonElement>('#nav-toggle');
  let open = false;

  function setOpen(value: boolean) {
    open = value;
    list.classList.toggle('open', value);
    toggle.setAttribute('aria-expanded', String(value));
  }

  toggle.addEventListener('click', () => setOpen(!open));
  // Choosing a page puts the list away, also when that page is a tab of this one. The name that was chosen is
  // then out of sight, so the keyboard carries on from the button, which has the new name beside it.
  list.addEventListener('click', event => {
    if (!open || !(event.target instanceof Element) || !event.target.closest('a')) return;
    const folded = toggle.offsetParent !== null;
    setOpen(false);
    if (folded && event.target.closest('a[href^="#"]')) toggle.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', event => { if (open && event.key === 'Escape') { setOpen(false); toggle.focus(); } });
  document.addEventListener('pointerdown', event => { if (open && event.target instanceof Node && !bar.contains(event.target)) setOpen(false); });
  bar.addEventListener('focusout', event => { if (open && event.relatedTarget instanceof Node && !bar.contains(event.relatedTarget)) setOpen(false); });
  bar.classList.add('ready');

  return { close() { setOpen(false); } };
}
