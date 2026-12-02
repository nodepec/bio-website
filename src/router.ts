import { isRoute, routes, type Route } from './commands.ts';
import { $ } from './dom.ts';

interface NavigateOptions { push?: boolean; focus?: 'tab' | 'page' }

/** Hash-based tabs following the ARIA tabs pattern (roving tabindex, arrows, Home/End). */
export function createRouter(onChange: (route: Route) => void) {
  const tabList = $('.tabs');
  const workspace = $('#workspace');
  const tabs = routes.map(name => $<HTMLAnchorElement>(`#tab-${name}`));
  const pages = routes.map(name => $(`#${name}`));
  let current: Route | undefined;

  // Keep the active tab visible when the tab strip scrolls on narrow screens.
  function reveal(tab: HTMLElement) {
    if (tabList.scrollWidth <= tabList.clientWidth) return;
    tabList.scrollTo({ left: tab.offsetLeft - (tabList.clientWidth - tab.offsetWidth) / 2 });
  }

  function navigate(next: Route, { push = true, focus }: NavigateOptions = {}) {
    const index = routes.indexOf(next);
    if (next !== current) {
      current = next;
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
      });
      pages.forEach((page, i) => { page.hidden = i !== index; });
      workspace.scrollTop = 0;
      reveal(tabs[index]!);
      onChange(next);
    }
    if (push && location.hash !== `#${next}`) history.pushState(null, '', `#${next}`);
    if (focus === 'tab') tabs[index]!.focus();
    else if (focus === 'page') pages[index]!.focus({ preventScroll: true });
  }

  function syncFromHash() {
    // No hash means home; an unknown one (such as the skip link's #workspace) keeps the current page.
    const value = location.hash.slice(1);
    navigate(isRoute(value) ? value : value && current ? current : 'profile', { push: false });
  }

  tabList.addEventListener('keydown', event => {
    const at = routes.indexOf(current ?? 'profile');
    const last = routes.length - 1;
    const moves: Record<string, number> = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    navigate(routes[target]!, { focus: 'tab' });
  });

  // In-page route links update history without the browser's jump-to-anchor scroll.
  document.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
    const route = event.target.closest<HTMLElement>('a[data-route]')?.dataset.route;
    if (route && isRoute(route)) { event.preventDefault(); navigate(route); }
  });

  // Fires for back/forward between entries and for hand-edited URLs.
  window.addEventListener('hashchange', syncFromHash);

  return {
    navigate,
    start: syncFromHash,
    get current(): Route { return current ?? 'profile'; },
  };
}
