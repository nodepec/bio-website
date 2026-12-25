import { describeClient, detectClient, sessionIP } from './client.ts';
import { $, setText } from './dom.ts';

const STAGGER_MS = 110;
const LEAVE_MS = 350;
const IP_TIMEOUT_MS = 4500;

interface BootOptions { animate: () => boolean; onOpen: () => void; onClose: () => void }

/** The arrival screen. Each opening gets a generation so late lookups can't write into a newer one. */
export function createBoot({ animate, onOpen, onClose }: BootOptions) {
  const screen = $('#boot');
  const app = $('#app');
  const rows = [...screen.querySelectorAll<HTMLElement>('.boot-rows div')];
  const ip = $('#boot-ip');
  const system = $('#boot-system');
  let generation = 0;
  let open = false;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let request: AbortController | undefined;

  function cancel() {
    generation++;
    request?.abort();
    timers.forEach(clearTimeout);
    timers = [];
  }

  function show() {
    if (open) return;
    onOpen();
    cancel();
    open = true;
    const current = generation;
    const controller = request = new AbortController();
    const write = (node: Node, text: string) => { if (current === generation) setText(node, text); };
    screen.classList.remove('leaving');
    screen.hidden = false;
    app.inert = true;
    screen.focus({ preventScroll: true });

    const stagger = animate();
    rows.forEach((row, index) => {
      row.classList.toggle('ready', !stagger);
      if (stagger) timers.push(setTimeout(() => row.classList.add('ready'), index * STAGGER_MS));
    });

    setText(system, describeClient(navigator.userAgent));
    void detectClient().then(value => write(system, value));
    setText($('#boot-network'), navigator.onLine ? 'interface up' : 'offline');
    if (!navigator.onLine) { setText(ip, 'unavailable'); return; }
    setText(ip, 'resolving');
    timers.push(setTimeout(() => controller.abort(), IP_TIMEOUT_MS));
    void sessionIP(controller.signal).catch(() => 'unavailable').then(value => write(ip, value));
  }

  function close() {
    if (!open) return;
    cancel();
    open = false;
    app.inert = false;
    if (animate()) {
      screen.classList.add('leaving');
      timers.push(setTimeout(() => { screen.hidden = true; }, LEAVE_MS));
    } else screen.hidden = true;
    onClose();
  }

  // Enter, Escape, or a tap anywhere continues.
  screen.addEventListener('click', close);
  screen.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); close(); }
  });

  return { show, close, get isOpen() { return open; } };
}
