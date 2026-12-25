import { isRoute, routes, type Route } from './commands.ts';
import { $ } from './dom.ts';

interface NavigateOptions { push?: boolean; focus?: boolean }

// Links to the six pages the site used to have still land somewhere sensible.
const moved: ReadonlyMap<string, Route> = new Map([['profile', 'home'], ['skills', 'about'], ['links', 'about'], ['writeups', 'projects']]);

export const routeFromHash = (hash: string): Route | undefined => {
  const name = hash.replace(/^#/, '');
  return isRoute(name) ? name : moved.get(name);
};

/** Hash-based pages following the ARIA tabs pattern (roving tabindex, arrows, Home/End). */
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
      if (!first && animate() && 'startViewTransition' in document) document.startViewTransition(() => show(next));
      else show(next);
    }
    if (push && location.hash !== `#${next}`) history.pushState(null, '', `#${next}`);
    if (focus) tabs[routes.indexOf(next)]!.focus();
  }

  // No hash means home; an unknown one (such as the skip link's) keeps the current page.
  const sync = () => navigate(routeFromHash(location.hash) ?? (location.hash && current ? current : 'home'), { push: false });

  $('.tabs').addEventListener('keydown', event => {
    const at = routes.indexOf(current ?? 'home');
    const last = routes.length - 1;
    const moves: Record<string, number> = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last };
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

  // Back and forward, and hand-edited URLs.
  window.addEventListener('popstate', sync);

  return { navigate, start: sync, get current(): Route { return current ?? 'home'; } };
}
