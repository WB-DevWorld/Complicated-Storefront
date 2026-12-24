import * as migration_20261224_023540_first from './20261224_023540_first';

export const migrations = [
  {
    up: migration_20261224_023540_first.up,
    down: migration_20261224_023540_first.down,
    name: '20261224_023540_first'
  },
];
