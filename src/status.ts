import { formatUptime } from './commands.ts';
import { $, setText } from './dom.ts';

const perthClock = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Perth', hour: '2-digit', minute: '2-digit', hour12: false });

/** Status bar clock, uptime, and connection state. Ticks pause while the tab is hidden. */
export function startStatus(startedAt: number, onTick: (elapsed: string, online: boolean) => void) {
  const bar = $('.status-bar');
  const connection = $('#connection-status');
  const session = $('#session-uptime');
  const clock = $('#perth-time');
  let timer: ReturnType<typeof setInterval> | undefined;

  function update() {
    const now = Date.now();
    const online = navigator.onLine;
    const elapsed = formatUptime(now - startedAt);
    if (bar.dataset.online !== String(online)) bar.dataset.online = String(online);
    setText(connection, online ? 'online' : 'offline');
    setText(session, `session ${elapsed}`);
    setText(clock, perthClock.format(now));
    onTick(elapsed, online);
  }

  function sync() {
    clearInterval(timer);
    timer = undefined;
    if (document.hidden) return;
    update();
    timer = setInterval(update, 1000);
  }

  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  document.addEventListener('visibilitychange', sync);
  sync();
}
