import { describeClient, detectClient, sessionIP } from './client.ts';
import { $, setText } from './dom.ts';

const STAGGER_MS = 110;
const IP_TIMEOUT_MS = 4500;

interface BootOptions {
  instant: () => boolean;
  onOpen: () => void;
  onClose: () => void;
}

/** The arrival screen. Each opening gets a generation so late lookups can't write into a newer one. */
export function createBoot({ instant, onOpen, onClose }: BootOptions) {
  const screen = $('#boot');
  const terminal = $('.terminal');
  const rows = [...screen.querySelectorAll<HTMLElement>('.boot-row')];
  const ip = $('#boot-ip');
  const system = $('#boot-system');
  const network = $('#boot-network');
  const uptime = $('#boot-uptime');
  let generation = 0;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let request: AbortController | undefined;

  function cancel() {
    generation++;
    request?.abort();
    timers.forEach(clearTimeout);
    timers = [];
  }

  function open() {
    onOpen();
    if (!screen.hidden) return;
    cancel();
    const current = generation;
    const controller = request = new AbortController();
    screen.hidden = false;
    terminal.classList.add('booting');
    screen.focus({ preventScroll: true });
    setText(system, describeClient(navigator.userAgent));

    const skip = instant();
    rows.forEach((row, index) => {
      row.classList.toggle('ready', skip);
      if (!skip) timers.push(setTimeout(() => row.classList.add('ready'), index * STAGGER_MS));
    });

    void detectClient().then(value => { if (current === generation) setText(system, value); });
    if (!navigator.onLine) { setText(ip, 'unavailable (offline)'); return; }
    setText(ip, 'resolving…');
    const timeout = setTimeout(() => controller.abort(), IP_TIMEOUT_MS);
    sessionIP(controller.signal)
      .catch(() => 'unavailable')
      .then(value => { if (current === generation) setText(ip, value); })
      .finally(() => clearTimeout(timeout));
  }

  function close() {
    if (screen.hidden) return;
    cancel();
    screen.hidden = true;
    terminal.classList.remove('booting');
    onClose();
  }

  // Enter, Escape, or a tap anywhere continues.
  screen.addEventListener('click', close);
  screen.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); close(); }
  });

  return {
    open,
    close,
    get isOpen() { return !screen.hidden; },
    /** Live rows, only touched while the screen is visible. */
    tick(elapsed: string, online: boolean) {
      if (screen.hidden) return;
      setText(uptime, elapsed);
      setText(network, online ? 'interface up' : 'offline');
    },
  };
}
