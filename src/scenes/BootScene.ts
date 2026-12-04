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
    const W = this.scale.width;
    const H = this.scale.height;
    this.add.rectangle(W / 2, H / 2, W, H, 0x1a1424);
    this.add
      .text(W / 2, H / 2 - 70, '🐱⚗️ Preparando la torre...', {
        fontFamily: 'monospace',
        fontSize: '26px',
        color: '#ffe08a',
      })
      .setOrigin(0.5);
    const barW = 480;
    const barH = 26;
    this.add
      .rectangle(W / 2, H / 2, barW, barH, 0x000000, 0.55)
      .setStrokeStyle(2, 0xcfc4e8);
    const fill = this.add
      .rectangle(W / 2 - barW / 2 + 4, H / 2, 0, barH - 8, 0x7ee081)
      .setOrigin(0, 0.5);
    const pct = this.add
      .text(W / 2, H / 2 + 50, '0%', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#cfc4e8',
      })
      .setOrigin(0.5);
    this.load.on('progress', (v: number) => {
      fill.width = (barW - 8) * v;
      pct.setText(`${Math.round(v * 100)}%`);
    });
    for (const a of ASSETS) {
      this.load.image(a, `assets/${a}.png`);
    }
  }

  create(): void {
    this.scene.start('GameScene', getPendingStart() ?? undefined);
  }
}
