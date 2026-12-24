import * as migration_20261224_023540_first from './20261224_023540_first';
import * as migration_20261224_083148_ships_from from './20261224_083148_ships_from';

export const migrations = [
  {
    up: migration_20261224_023540_first.up,
    down: migration_20261224_023540_first.down,
    name: '20261224_023540_first',
  },
  {
    up: migration_20261224_083148_ships_from.up,
    down: migration_20261224_083148_ships_from.down,
    name: '20261224_083148_ships_from'
  },
];
