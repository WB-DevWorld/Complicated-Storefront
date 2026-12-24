import * as migration_20261224_023540_first from './20261224_023540_first';
import * as migration_20261224_081253_pictures_home from './20261224_081253_pictures_home';
import * as migration_20261224_083540_designs from './20261224_083540_designs';
import * as migration_20261224_084817_ships_from from './20261224_084817_ships_from';
import * as migration_20261224_085056_banners from './20261224_085056_banners';
import * as migration_20261224_093211_promises from './20261224_093211_promises';
import * as migration_20261224_095257_search_words from './20261224_095257_search_words';
import * as migration_20261224_105143_list_pictures from './20261224_105143_list_pictures';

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
    up: migration_20261224_093211_promises.up,
    down: migration_20261224_093211_promises.down,
    name: '20261224_093211_promises',
  },
  {
    up: migration_20261224_095257_search_words.up,
    down: migration_20261224_095257_search_words.down,
    name: '20261224_095257_search_words',
  },
  {
    up: migration_20261224_105143_list_pictures.up,
    down: migration_20261224_105143_list_pictures.down,
    name: '20261224_105143_list_pictures'
  },
];
