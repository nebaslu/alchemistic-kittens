import Phaser from 'phaser';
import { getPendingStart } from '../game/session';

const ASSETS = [
  'floor',
  'floor-b',
  'floor-rune',
  'floor-crack',
  'base',
  'cat',
  'bottle',
  'cauldron',
  'cauldron-cooking',
  'cauldron-ready',
  'cauldron-boom',
  'station-mortar',
  'station-mortar-grinding',
  'station-mortar-ground',
  'station-counter',
  'station-wand',
  'station-ingredient',
  'char-idle',
  'char-carry',
  'char-stir',
  'char-grind',
  'char-clean',
  'char-cheer',
  'char-front0',
  'char-front1',
  'char-side0',
  'char-side1',
  'char-back0',
  'char-back1',
  'ing-catnip',
  'ing-hairball',
  'ing-meow3am',
  'ing-fairyDust',
  'ing-sirenTear',
  'ing-scratcherRope',
];

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    for (const a of ASSETS) {
      this.load.image(a, `assets/${a}.png`);
    }
  }

  create(): void {
    this.scene.start('GameScene', getPendingStart() ?? undefined);
  }
}
