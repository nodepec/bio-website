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
  const reveal = $('#boot-reveal');
  const system = $('#boot-system');
  const enter = $<HTMLButtonElement>('#boot-enter');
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

  /** Writes only while the opening it was made in is still the current one. */
  function writer() {
    const current = generation;
    return (node: Node, text: string) => { if (current === generation) setText(node, text); };
  }

  /** Only on request, so a shared screen or a screenshot does not give the address away. */
  function lookUpIP() {
    const write = writer();
    const controller = request = new AbortController();
    reveal.hidden = true;
    enter.focus({ preventScroll: true }); // Enter continues again.
    setText(ip, 'resolving');
    timers.push(setTimeout(() => controller.abort(), IP_TIMEOUT_MS));
    void sessionIP(controller.signal).catch(() => 'unavailable').then(value => write(ip, value));
  }

  function show() {
    if (open) return;
    onOpen();
    cancel();
    open = true;
    const write = writer();
    screen.classList.remove('leaving');
    screen.hidden = false;
    app.inert = true;
    // On the button that continues, so that Enter and Space both do, and it is plain where the keyboard is.
    enter.focus({ preventScroll: true });

    const stagger = animate();
    rows.forEach((row, index) => {
      row.classList.toggle('ready', !stagger);
      if (stagger) timers.push(setTimeout(() => row.classList.add('ready'), index * STAGGER_MS));
    });

    setText(system, describeClient(navigator.userAgent));
    void detectClient().then(value => write(system, value));
    setText($('#boot-network'), navigator.onLine ? 'interface up' : 'offline');
    setText(ip, navigator.onLine ? 'hidden' : 'unavailable');
    reveal.hidden = !navigator.onLine;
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

  reveal.addEventListener('click', event => { event.stopPropagation(); lookUpIP(); });

  // Enter, Escape, or a tap anywhere else continues.
  screen.addEventListener('click', close);
  screen.addEventListener('keydown', event => {
    if (event.target === reveal && event.key === 'Enter') return; // It presses the button.
    if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); close(); }
  });

  return { show, close, get isOpen() { return open; } };
}
