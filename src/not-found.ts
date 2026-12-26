import { createCat } from './cat.ts';
import { $ } from './dom.ts';
import { pageSettings } from './settings.ts';
import { themeColors } from './theme.ts';

/** The page for an address that leads nowhere. It is complete without this, which adds the cat and the visitor's settings. */
const settings = pageSettings();
const cat = createCat($<HTMLCanvasElement>('#cat'), {
  animate: () => settings.effects,
  colors: () => themeColors[settings.theme],
  message: '404 not found  //  nothing here but a cat  //  try home, projects, about, the challenges or the writeups  //  ',
});
settings.changed = () => { cat.recolor(); cat.sync(); };
cat.show(true);
