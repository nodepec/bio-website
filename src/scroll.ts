/**
 * What the pictures of a project page do as the page scrolls. This only notes where the visitor is, as classes.
 * Everything that moves is in projects.css, under the effects setting, so switching that takes hold at once.
 * Without this script every picture is simply there.
 */
export function createScrollEffects() {
  // The page scrolls inside this frame, not in the window.
  const root = document.querySelector('#workspace');
  const pictures = root?.querySelectorAll('.shot');
  if (!root || !pictures?.length) return;

  // Ahead of time, because a browser may not fetch a lazy picture while a mask covers it.
  const near = new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      for (const image of target.querySelectorAll('img')) image.loading = 'eager';
    }
  }, { root, rootMargin: '100% 0px' });
  for (const holder of new Set([...pictures].map(picture => picture.closest('.walk') ?? picture))) near.observe(holder);

  // A picture is uncovered the first time it is well inside the frame, and then left alone.
  const entered = new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      const image = target.querySelector('img');
      const show = () => target.classList.remove('waiting');
      if (!image || image.complete) { show(); continue; }
      image.addEventListener('load', show, { once: true });
      image.addEventListener('error', show, { once: true });
    }
  }, { root, rootMargin: '0px 0px -15% 0px' });
  for (const picture of root.querySelectorAll('.shot.reveal')) { picture.classList.add('waiting'); entered.observe(picture); }

  // A step has been reached once its top is above a line a little below the middle of the frame, however far above.
  // That is where it comes level with the picture. A jump past several of them ends in the right place, and
  // scrolling back undoes them in turn.
  for (const walk of root.querySelectorAll('.walk')) {
    const steps = [...walk.querySelectorAll('.step')];
    const texts = steps.map(step => step.querySelector('.step-text')!);
    const reached = new Set<Element>();
    const mark = () => {
      const current = Math.max(0, texts.findLastIndex(text => reached.has(text)));
      steps.forEach((step, index) => {
        step.classList.toggle('reached', index <= current);
        step.classList.toggle('current', index === current);
      });
    };
    const line = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) if (isIntersecting) reached.add(target); else reached.delete(target);
      mark();
    }, { root, rootMargin: '100000px 0px -42% 0px' });
    mark();
    for (const text of texts) line.observe(text);
    walk.classList.add('live');
  }
}
