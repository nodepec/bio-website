import { createCat } from './cat.ts';
import { $ } from './dom.ts';
import { createMotion } from './motion.ts';
import { createNav } from './nav.ts';

/** The page for an address that leads nowhere. It is complete without this, which adds the cat, the menu and the effects setting. */
const motion = createMotion();
createNav();
const cat = createCat($<HTMLCanvasElement>('#cat'), {
  animate: () => motion.on,
  message: '404 not found  //  nothing here but a cat  //  try home, projects, about, the challenges or the writeups  //  ',
});
motion.onChange(() => cat.sync());
cat.show(true);
