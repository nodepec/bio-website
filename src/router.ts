import { isRoute, routes, type Route } from './commands.ts';
import { $, transition } from './dom.ts';

interface NavigateOptions { push?: boolean; focus?: boolean }

// Links to the six pages the site used to have still land somewhere sensible.
const moved: ReadonlyMap<string, Route> = new Map([['profile', 'home'], ['skills', 'about'], ['links', 'about'], ['writeups', 'projects']]);

export const routeFromHash = (hash: string): Route | undefined => {
  const name = hash.replace(/^#/, '');
  return isRoute(name) ? name : moved.get(name);
};

/**
 * Hash-based pages following the ARIA tabs pattern (roving tabindex, arrows, Home/End).
 * The other names in the top bar are plain links to pages of their own, and stay out of this.
 */
export function createRouter(onChange: (route: Route) => void, animate: () => boolean) {
  const workspace = $('#workspace');
  const tabs = routes.map(name => $<HTMLAnchorElement>(`#tab-${name}`));
  const views = routes.map(name => $(`#${name}`));
  let current: Route | undefined;

  function show(next: Route) {
    routes.forEach((name, index) => {
      const active = name === next;
      tabs[index]!.setAttribute('aria-selected', String(active));
      tabs[index]!.tabIndex = active ? 0 : -1;
      views[index]!.classList.toggle('active', active);
    });
    workspace.scrollTop = 0;
    onChange(next);
  }

  function navigate(next: Route, { push = true, focus = false }: NavigateOptions = {}) {
    const first = !current;
    if (next !== current) {
      current = next;
      if (!first && animate() && 'startViewTransition' in document) transition(() => show(next));
      else show(next);
    }
    if (push && location.hash !== `#${next}`) history.pushState(null, '', `#${next}`);
    if (focus) tabs[routes.indexOf(next)]!.focus();
  }

  // No hash means home; an unknown one (such as the skip link's) keeps the current page.
  const sync = () => navigate(routeFromHash(location.hash) ?? (location.hash && current ? current : 'home'), { push: false });

  $('#tabs').addEventListener('keydown', event => {
    const at = routes.indexOf(current ?? 'home');
    const last = routes.length - 1;
    const next = at === last ? 0 : at + 1;
    const previous = at === 0 ? last : at - 1;
    // Up and down as well: folded into the menu, the tabs are a column.
    const moves: Record<string, number> = { ArrowRight: next, ArrowDown: next, ArrowLeft: previous, ArrowUp: previous, Home: 0, End: last };
    const target = moves[event.key];
    if (target === undefined) return;
    event.preventDefault();
    navigate(routes[target]!, { focus: true });
  });

  tabs.forEach((tab, index) => tab.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(routes[index]!);
  }));

  // A link in the page to one of these pages, such as "View projects", changes page the same way.
  workspace.addEventListener('click', event => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    const route = link ? routeFromHash(link.hash) : undefined;
    if (!route || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(route);
    workspace.focus({ preventScroll: true });
  });

  // Back and forward, and hand-edited URLs.
  window.addEventListener('popstate', sync);

  return { navigate, start: sync, get current(): Route { return current ?? 'home'; } };
}
