import Phaser from 'phaser';
import type { Item } from './types';
import type { Station } from './Station';
import { INGREDIENTS } from './data/ingredients';

export interface MoveInput {
  x: number;
  y: number;
}

export class Player {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly heldText: Phaser.GameObjects.Text;
  item: Item | null = null;
  x: number;
  y: number;
  private readonly speed: number;
  private now = 0;
  private poseUntil = 0;
  private poseTexture = 'char-idle';
  private facing: 'down' | 'up' | 'side' = 'down';
  private frameClock = 0;
  private frameIndex = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, speed = 235) {
    this.x = x;
    this.y = y;
    this.speed = speed;
    this.sprite = scene.add
      .sprite(x, y, 'char-idle')
      .setDepth(20)
      .setOrigin(0.5, 0.92);
    this.heldText = scene.add
      .text(x, y - 118, '', { fontSize: '22px' })
      .setOrigin(0.5)
      .setDepth(21);
  }

  setPose(texture: string, seconds: number): void {
    this.poseTexture = texture;
    this.poseUntil = this.now + seconds;
  }

  update(dt: number, input: MoveInput, stations: Station[]): void {
    this.now += dt;
    const posing = this.now < this.poseUntil;
    let vx = input.x;
    let vy = input.y;
    const mag = Math.hypot(vx, vy);
    if (mag > 1) {
      vx /= mag;
      vy /= mag;
    }
    if (posing) {
      if (this.sprite.anims.isPlaying || this.sprite.texture.key !== this.poseTexture) {
        this.sprite.stop();
        this.sprite.setTexture(this.poseTexture);
      }
    } else if (mag > 0.05) {
      if (Math.abs(vx) >= Math.abs(vy)) {
        this.facing = 'side';
        this.sprite.setFlipX(vx < 0);
      } else {
        this.facing = vy > 0 ? 'down' : 'up';
        this.sprite.setFlipX(false);
      }
      this.frameClock += dt;
      if (this.frameClock >= 0.15) {
        this.frameClock = 0;
        this.frameIndex = this.frameIndex === 0 ? 1 : 0;
      }
      this.sprite.setTexture(`char-${this.facing}${this.frameIndex}`);
    } else {
      this.frameIndex = 0;
      const idleKey = this.item
        ? 'char-carry'
        : this.facing === 'up'
          ? 'char-back0'
          : this.facing === 'side'
            ? 'char-side0'
            : 'char-idle';
      if (this.sprite.anims.isPlaying || this.sprite.texture.key !== idleKey) {
        this.sprite.stop();
        this.sprite.setTexture(idleKey);
      }
    }
    if (Math.abs(vx) > 0.05) {
      this.sprite.setFlipX(vx < 0);
    }
    const nx = this.x + vx * this.speed * dt;
    const ny = this.y + vy * this.speed * dt;
    if (!this.collides(nx, this.y, stations)) this.x = nx;
    if (!this.collides(this.x, ny, stations)) this.y = ny;
    this.x = Phaser.Math.Clamp(this.x, 40, 920);
    this.y = Phaser.Math.Clamp(this.y, 120, 600);
    this.sprite.setPosition(this.x, this.y);
    this.heldText.setPosition(this.x, this.y - 118);
    this.refreshHeld();
  }

  private collides(x: number, y: number, stations: Station[]): boolean {
    const r = 14;
    for (const s of stations) {
      if (
        x + r > s.hit.x &&
        x - r < s.hit.x + s.hit.width &&
        y + r > s.hit.y &&
        y - r < s.hit.y + s.hit.height
      ) {
        return true;
      }
    }
    return false;
  }

  nearest(stations: Station[], maxDist = 92): Station | null {
    let best: Station | null = null;
    let bestD = maxDist;
    for (const s of stations) {
      const d = Phaser.Math.Distance.Between(this.x, this.y, s.cx, s.cy);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  private refreshHeld(): void {
    this.heldText.setText(this.item ? Player.itemEmoji(this.item) : '');
  }

  static itemEmoji(item: Item): string {
    switch (item.kind) {
      case 'ingredient':
        return item.ingredient
          ? INGREDIENTS[item.ingredient].emoji + (item.processed ? '✅' : '')
          : '';
      case 'potion':
        return '🧪';
      case 'wand':
        return '🪄';
    }
  }
}
