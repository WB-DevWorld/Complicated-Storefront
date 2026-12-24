import * as migration_20261224_023540_first from './20261224_023540_first';
import * as migration_20261224_081253_pictures_home from './20261224_081253_pictures_home';
import * as migration_20261224_083540_designs from './20261224_083540_designs';
import * as migration_20261224_084817_ships_from from './20261224_084817_ships_from';
import * as migration_20261224_085056_banners from './20261224_085056_banners';
import * as migration_20261224_101725_newsletter from './20261224_101725_newsletter';

export const migrations = [
  {
    up: migration_20261224_023540_first.up,
    down: migration_20261224_023540_first.down,
    name: '20261224_023540_first',
  },
  {
    up: migration_20261224_081253_pictures_home.up,
    down: migration_20261224_081253_pictures_home.down,
    name: '20261224_081253_pictures_home',
  },
  {
    up: migration_20261224_083540_designs.up,
    down: migration_20261224_083540_designs.down,
    name: '20261224_083540_designs',
  },
  {
    up: migration_20261224_084817_ships_from.up,
    down: migration_20261224_084817_ships_from.down,
    name: '20261224_084817_ships_from',
  },
  {
    up: migration_20261224_085056_banners.up,
    down: migration_20261224_085056_banners.down,
    name: '20261224_085056_banners',
  },
  {
    up: migration_20261224_101725_newsletter.up,
    down: migration_20261224_101725_newsletter.down,
    name: '20261224_101725_newsletter'
  },
];
