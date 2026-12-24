import * as migration_20261224_023540_first from './20261224_023540_first';
import * as migration_20261224_081253_pictures_home from './20261224_081253_pictures_home';
import * as migration_20261224_082835_designs from './20261224_082835_designs';
import * as migration_20261224_083441_banners from './20261224_083441_banners';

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
    up: migration_20261224_082835_designs.up,
    down: migration_20261224_082835_designs.down,
    name: '20261224_082835_designs',
  },
  {
    up: migration_20261224_083441_banners.up,
    down: migration_20261224_083441_banners.down,
    name: '20261224_083441_banners'
  },
];
