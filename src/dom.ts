/** Required-element lookup. A missing hook is a markup bug, so fail loudly at startup. */
export function $<T extends Element = HTMLElement>(selector: string, scope: ParentNode = document): T {
  const element = scope.querySelector<T>(selector);
  if (!element) throw new Error(`Missing UI element: ${selector}`);
  return element;
}

/** Write text only when it changes, so once-a-second ticks leave stable nodes alone. */
export function setText(node: Node, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

/** Preferences stay local, and the site still works when storage is blocked. */
export const preferences = {
  get(key: string): string | null {
    try { return localStorage.getItem(`nodepec:${key}`); } catch { return null; }
  },
  set(key: string, value: string) {
    try { localStorage.setItem(`nodepec:${key}`, value); } catch { /* Session-only preference. */ }
  },
  /** True from the second page load in the same tab onwards. */
  visited(): boolean {
    try {
      const seen = sessionStorage.getItem('nodepec:visited') === '1';
      sessionStorage.setItem('nodepec:visited', '1');
      return seen;
    } catch { return false; }
  },
};

/** Make a change as a view transition. A transition that gets skipped still makes its change, so that is not an error. */
export function transition(update: () => void, type?: string) {
  void (type ? document.startViewTransition({ update, types: [type] }) : document.startViewTransition(update)).ready.catch(() => {});
}

/** Moving between this site's pages is a view transition, unless effects are off. */
export function pageTransitions(allowed: () => boolean) {
  for (const name of ['pageswap', 'pagereveal']) {
    window.addEventListener(name, event => {
      const { viewTransition } = event as Event & { viewTransition?: ViewTransition | null };
      viewTransition?.ready.catch(() => {});
      if (!allowed()) viewTransition?.skipTransition();
    });
  }
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(message: string) {
  const element = $('#toast');
  clearTimeout(toastTimer);
  element.textContent = message;
  element.hidden = false;
  toastTimer = setTimeout(() => { element.hidden = true; }, 3500);
}
