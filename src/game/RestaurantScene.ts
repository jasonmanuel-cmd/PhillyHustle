import Phaser from 'phaser';
import { SimulationEngine, STATION_COORDS } from '../engine/SimulationEngine';
import { getMenuItemById } from '../engine/configLoader';
import { CookingSlot, CustomerEntity, HiredEmployee, StationId, TableState } from '../engine/types';
import { soundManager } from '../audio/SoundManager';

export interface SceneCallbacks {
  onSelectStation: (station: StationId, detail?: { slotId?: string; tableId?: number }) => void;
  onSyncHud: () => void;
  isReducedMotion: () => boolean;
}

interface FloatingPopup {
  text: Phaser.GameObjects.Text;
  vy: number;
  life: number;
}

export class RestaurantScene extends Phaser.Scene {
  private engine: SimulationEngine;
  private callbacks: SceneCallbacks;

  private bgLayer!: Phaser.GameObjects.Graphics;
  private decorLayer!: Phaser.GameObjects.Container;
  private stationLayer!: Phaser.GameObjects.Graphics;
  private entityLayer!: Phaser.GameObjects.Graphics;
  private lightOverlayLayer!: Phaser.GameObjects.Graphics;
  private lampGlowSprites: Phaser.GameObjects.Image[] = [];
  private expoGlowSprite!: Phaser.GameObjects.Image;
  private particleLayer!: Phaser.GameObjects.Graphics;
  private labelLayer!: Phaser.GameObjects.Container;

  private stationBadgeTexts: Map<string, Phaser.GameObjects.Text> = new Map();
  private tableLabels: Map<number, Phaser.GameObjects.Text> = new Map();
  private customerLabels: Map<string, Phaser.GameObjects.Text> = new Map();
  private employeeLabels: Map<string, Phaser.GameObjects.Text> = new Map();
  private trayCountText!: Phaser.GameObjects.Text;
  private registerPromptText!: Phaser.GameObjects.Text;

  private popups: FloatingPopup[] = [];
  private particles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    color: number;
    alpha: number;
    life: number;
  }> = [];
  private animTime = 0;
  private hudSyncAcc = 0;
  private lastVisualSignature = '';
  private lastDaySeen = 1;
  private hoveredZone: StationId | null = null;

  constructor(engine: SimulationEngine, callbacks: SceneCallbacks) {
    super({ key: 'RestaurantScene' });
    this.engine = engine;
    this.callbacks = callbacks;
  }

  public create(): void {
    this.bgLayer = this.add.graphics();
    this.decorLayer = this.add.container(0, 0);
    this.stationLayer = this.add.graphics();
    this.entityLayer = this.add.graphics();
    this.lightOverlayLayer = this.add.graphics();
    this.particleLayer = this.add.graphics();
    this.labelLayer = this.add.container(0, 0);

    this.createGlowTextures();
    this.drawStaticArchitecture();
    this.createAmbientGlowSprites();
    this.createPersistentLabels();

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.hoveredZone = this.hitTestStation(pointer.x, pointer.y);
    });

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      soundManager.unlockAndStartMusic();
      this.handleWorldClick(pointer.x, pointer.y);
    });
  }

  private drawStaticArchitecture(): void {
    const g = this.bgLayer;
    g.clear();

    // 1. Kitchen Quarry Tile Floor (Sleek dark charcoal slate with specular grout)
    g.fillStyle(0x1a2028, 1);
    g.fillRect(0, 96, 1200, 250);
    for (let y = 96; y < 346; y += 36) {
      for (let x = 0; x < 1200; x += 36) {
        const alt = ((x / 36 + (y - 96) / 36) | 0) % 2 === 0;
        g.fillStyle(alt ? 0x212832 : 0x1b212a, 1);
        g.fillRect(x + 1, y + 1, 34, 34);
      }
    }
    // Subtle stainless drainage/trim lines
    g.lineStyle(1, 0x334155, 0.35);
    g.lineBetween(0, 98, 1200, 98);

    // 2. North Philly Exposed Multi-Tone Brick Back Wall
    const brickPalette = [0x6e2322, 0x7d2926, 0x5c1c1c, 0x742523, 0x862e29];
    g.fillStyle(0x3a1312, 1); // dark mortar base
    g.fillRect(0, 0, 1200, 96);
    for (let row = 0; row < 6; row++) {
      const by = row * 16 + 1;
      const offset = (row % 2) * 20;
      for (let col = -1; col < 32; col++) {
        const bx = col * 40 + offset + 1;
        const color = brickPalette[(row * 7 + col * 3 + 100) % brickPalette.length];
        g.fillStyle(color, 1);
        g.fillRoundedRect(bx, by, 37, 13, 2);
        // Top highlight on each brick
        g.fillStyle(0xffffff, 0.05);
        g.fillRect(bx + 2, by + 1, 33, 2);
      }
    }

    // Brass cornice & dark mahogany wainscot trim under brick
    g.fillStyle(0x2b1710, 1);
    g.fillRect(0, 92, 1200, 8);
    g.fillStyle(0xd99b26, 0.9);
    g.fillRect(0, 91, 1200, 2);

    // 3. Dining Room Floor (Warm Walnut & Classic Checkered Philly Diner Inlay)
    g.fillStyle(0x261a14, 1);
    g.fillRect(0, 346, 1200, 374);
    for (let y = 346; y < 720; y += 42) {
      for (let x = 0; x < 1200; x += 42) {
        const isLight = ((x / 42 + (y - 346) / 42) | 0) % 2 === 0;
        g.fillStyle(isLight ? 0x32241c : 0x261b15, 1);
        g.fillRect(x, y, 42, 42);
        g.lineStyle(1, 0x1a120d, 0.35);
        g.strokeRect(x, y, 42, 42);
      }
    }

    // Crimson & Gold Welcome Runner Carpet from Entrance toward Register
    g.fillStyle(0x741c1d, 0.92);
    g.fillRoundedRect(70, 520, 92, 180, 6);
    g.lineStyle(2, 0xf4a226, 0.75);
    g.strokeRoundedRect(76, 526, 80, 168, 4);

    // Double Glass Storefront Entrance Doors (Bottom-Left)
    g.fillStyle(0x1e293b, 1);
    g.fillRoundedRect(48, 650, 136, 56, 8);
    g.fillStyle(0x38bdf8, 0.16);
    g.fillRoundedRect(54, 656, 58, 44, 4);
    g.fillRoundedRect(120, 656, 58, 44, 4);
    g.lineStyle(2.5, 0xd99b26, 0.95);
    g.strokeRoundedRect(48, 650, 136, 56, 8);
    // Brass push bars
    g.fillStyle(0xf4a226, 1);
    g.fillRect(68, 675, 32, 4);
    g.fillRect(134, 675, 32, 4);

    // 4. Upscale Mahogany & Carrara Marble Service Counter
    // Drop shadow
    g.fillStyle(0x000000, 0.4);
    g.fillRect(136, 372, 996, 10);
    // Counter base (fluted mahogany)
    g.fillStyle(0x4a2515, 1);
    g.fillRect(136, 324, 992, 48);
    g.lineStyle(1, 0x2b1309, 0.8);
    for (let x = 152; x < 1120; x += 24) {
      g.lineBetween(x, 334, x, 368);
    }
    // Polished marble/stainless counter top
    g.fillStyle(0xe2e8f0, 1);
    g.fillRoundedRect(132, 316, 1000, 14, 4);
    g.fillStyle(0xffffff, 0.45);
    g.fillRect(136, 318, 992, 3);
    // Brass foot rail along dining front
    g.fillStyle(0xd99b26, 0.95);
    g.fillRect(140, 369, 984, 4);

    // 5. Overhead Kitchen Exhaust Hood (above Prep, Grill, Fryer)
    g.fillStyle(0x64748b, 0.95);
    g.fillRoundedRect(465, 96, 545, 22, 4);
    g.fillStyle(0x94a3b8, 0.85);
    g.fillRect(475, 98, 525, 6);
    g.lineStyle(2, 0x334155, 0.9);
    g.strokeRoundedRect(465, 96, 545, 22, 4);

    this.rebuildDecorLayer();
  }

  private rebuildDecorLayer(): void {
    this.decorLayer.removeAll(true);

    // Centerpiece Illuminated Chalkboard Menu with Brass Corner Brackets
    const board = this.add.graphics();
    board.fillStyle(0x11161c, 1);
    board.fillRoundedRect(360, 10, 480, 76, 8);
    board.lineStyle(4, 0x5c3419, 1);
    board.strokeRoundedRect(360, 10, 480, 76, 8);
    board.lineStyle(1.5, 0xd99b26, 0.85);
    board.strokeRoundedRect(365, 15, 470, 66, 5);
    // Brass corner studs
    board.fillStyle(0xf4a226, 1);
    for (const [cx, cy] of [
      [366, 16],
      [834, 16],
      [366, 80],
      [834, 80],
    ]) {
      board.fillCircle(cx, cy, 3);
    }
    this.decorLayer.add(board);

    const title = this.add
      .text(600, 20, "★  PHIL'S CHEESESTEAKS & MORE  ★", {
        fontFamily: 'Bebas Neue, Inter, sans-serif',
        fontSize: '25px',
        color: '#F4A226',
        letterSpacing: 2,
      })
      .setOrigin(0.5, 0);
    const sub = this.add
      .text(600, 48, 'PHILLY CLASSIC  $11.99   |   CHEESESTEAK WHIZ  $11.99   |   FRIES  $4.00', {
        fontFamily: 'Inter, sans-serif',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#FAF3E0',
      })
      .setOrigin(0.5, 0);
    const addr = this.add
      .text(600, 64, '1112 19TH ST • DOWNTOWN BAKERSFIELD • NORTH PHILLY FLAVOR', {
        fontFamily: 'Inter, sans-serif',
        fontSize: '9px',
        color: '#CBD5E1',
      })
      .setOrigin(0.5, 0);
    this.decorLayer.add([title, sub, addr]);

    // Left Philly Street Sign (Authentic Green & White Philadelphia Sign Style!)
    const phillySign = this.add.graphics();
    phillySign.fillStyle(0x065f46, 1);
    phillySign.fillRoundedRect(38, 16, 224, 56, 6);
    phillySign.lineStyle(2.5, 0xfaf3e0, 0.95);
    phillySign.strokeRoundedRect(42, 20, 216, 48, 4);
    // Tiny Liberty Bell gold emblem on left
    phillySign.fillStyle(0xf4a226, 1);
    phillySign.fillCircle(65, 44, 11);
    phillySign.fillStyle(0x065f46, 1);
    phillySign.fillRect(63, 35, 4, 12);
    this.decorLayer.add(phillySign);
    this.decorLayer.add(
      this.add
        .text(162, 44, 'BROAD ST  ×  19TH ST\nNORTH PHILLY TO BAKERSFIELD', {
          fontFamily: 'Inter, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#FAF3E0',
          align: 'center',
        })
        .setOrigin(0.5)
    );

    // Right Sign: Burger Hut Legacy / Marketing Neon Plaque
    const mktLevel = this.engine.equipmentLevels.marketing ?? 1;
    const rightSign = this.add.graphics();
    rightSign.fillStyle(mktLevel >= 2 ? 0x2d0b10 : 0x181e27, 1);
    rightSign.fillRoundedRect(938, 16, 224, 56, 6);
    rightSign.lineStyle(2.5, mktLevel >= 2 ? 0xfbbf24 : 0xd99b26, 0.95);
    rightSign.strokeRoundedRect(942, 20, 216, 48, 4);
    this.decorLayer.add(rightSign);
    this.decorLayer.add(
      this.add
        .text(
          1050,
          44,
          mktLevel >= 3
            ? '★ BEST OF BAKERSFIELD ★\nAUTHENTIC CHEEZ WHIZ'
            : 'BURGER HUT LEGACY\nEST. 1978  •  OPEN LUNCH',
          {
            fontFamily: 'Inter, sans-serif',
            fontSize: '10px',
            fontStyle: 'bold',
            color: mktLevel >= 2 ? '#FDE68A' : '#E2E8F0',
            align: 'center',
          }
        )
        .setOrigin(0.5)
    );

    // Warm Hanging Edison Pendant Lamps along Counter & Dining
    const lampXs = [245, 430, 615, 800, 985];
    const lampG = this.add.graphics();
    for (const lx of lampXs) {
      lampG.lineStyle(2, 0x1e293b, 1);
      lampG.lineBetween(lx, 86, lx, 102);
      lampG.fillStyle(0xd99b26, 1);
      lampG.fillEllipse(lx, 104, 18, 8);
      lampG.fillStyle(0xfef08a, 0.95);
      lampG.fillCircle(lx, 107, 4);
    }
    this.decorLayer.add(lampG);

    // Entrance Label
    this.decorLayer.add(
      this.add
        .text(116, 696, 'PHIL’S ENTRANCE', {
          fontFamily: 'Inter, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#FDE68A',
        })
        .setOrigin(0.5)
    );
  }

  private createPersistentLabels(): void {
    const stationTitles: Array<{ id: string; x: number; y: number; text: string }> = [
      { id: 'fridge', x: STATION_COORDS.fridge.x, y: 112, text: 'WALK-IN FRIDGE' },
      { id: 'prep', x: STATION_COORDS.prep.x, y: 112, text: 'PREP & WHIZ' },
      { id: 'grill', x: STATION_COORDS.grill.x, y: 112, text: 'FLAT-TOP GRILL' },
      { id: 'fryer', x: STATION_COORDS.fryer.x, y: 112, text: 'DEEP FRYER' },
      { id: 'drinks', x: STATION_COORDS.drinks.x, y: 112, text: 'FOUNTAIN' },
      { id: 'register', x: STATION_COORDS.register.x, y: 304, text: 'REGISTER / POS' },
      { id: 'expo', x: STATION_COORDS.expo.x, y: 304, text: 'EXPO / HEAT PASS' },
      { id: 'takeout', x: STATION_COORDS.takeout.x, y: 304, text: 'TAKEOUT PICKUP' },
    ];

    for (const st of stationTitles) {
      const t = this.add
        .text(st.x, st.y, st.text, {
          fontFamily: 'Inter, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#FAF3E0',
          backgroundColor: '#141921',
          padding: { x: 7, y: 2 },
        })
        .setOrigin(0.5);
      this.labelLayer.add(t);
      this.stationBadgeTexts.set(st.id, t);
    }

    this.trayCountText = this.add
      .text(STATION_COORDS.expo.x, 366, 'Expo Counter: 0 items', {
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#FDE68A',
        backgroundColor: '#171d26',
        padding: { x: 8, y: 2 },
      })
      .setOrigin(0.5);
    this.labelLayer.add(this.trayCountText);

    this.registerPromptText = this.add
      .text(STATION_COORDS.register.x, 384, '', {
        fontFamily: 'Inter, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#111827',
        backgroundColor: '#F4A226',
        padding: { x: 8, y: 2 },
      })
      .setOrigin(0.5)
      .setVisible(false);
    this.labelLayer.add(this.registerPromptText);
  }

  private hitTestStation(x: number, y: number): StationId | null {
    if (y >= 110 && y <= 268) {
      if (x >= 40 && x <= 190) return 'fridge';
      if (x >= 225 && x <= 465) return 'prep';
      if (x >= 480 && x <= 765) return 'grill';
      if (x >= 780 && x <= 1015) return 'fryer';
      if (x >= 1025 && x <= 1165) return 'drinks';
    }
    if (y >= 295 && y <= 395) {
      if (x >= 165 && x <= 335) return 'register';
      if (x >= 460 && x <= 780) return 'expo';
    }
    if (y >= 410 && y <= 690 && x >= 310) {
      return 'dining';
    }
    return null;
  }

  private handleWorldClick(x: number, y: number): void {
    if (this.engine.phase !== 'playing') return;

    // 1. Check direct slot clicks on Grill / Fryer / Prep
    const grillClicked = this.findClickedSlot(
      this.engine.grillSlots,
      STATION_COORDS.grill.x,
      STATION_COORDS.grill.y,
      x,
      y
    );
    if (grillClicked) {
      if (grillClicked.status === 'burned') {
        this.engine.discardBurnedOrSlot(grillClicked.id);
      } else if (grillClicked.status === 'cooking') {
        this.engine.seasonGrillSlot(grillClicked.id);
      } else if (grillClicked.status === 'ready') {
        this.engine.finishSlotToTray(grillClicked);
      } else {
        this.callbacks.onSelectStation('grill', { slotId: grillClicked.id });
      }
      this.callbacks.onSyncHud();
      return;
    }

    const fryerClicked = this.findClickedSlot(
      this.engine.fryerSlots,
      STATION_COORDS.fryer.x,
      STATION_COORDS.fryer.y,
      x,
      y
    );
    if (fryerClicked) {
      if (fryerClicked.status === 'burned') {
        this.engine.discardBurnedOrSlot(fryerClicked.id);
      } else if (fryerClicked.status === 'ready') {
        this.engine.finishSlotToTray(fryerClicked);
      } else {
        this.callbacks.onSelectStation('fryer', { slotId: fryerClicked.id });
      }
      this.callbacks.onSyncHud();
      return;
    }

    const prepClicked = this.findClickedSlot(
      this.engine.prepSlots,
      STATION_COORDS.prep.x,
      STATION_COORDS.prep.y,
      x,
      y
    );
    if (prepClicked) {
      if (prepClicked.status === 'ready') {
        this.engine.finishSlotToTray(prepClicked);
      } else {
        this.callbacks.onSelectStation('prep', { slotId: prepClicked.id });
      }
      this.callbacks.onSyncHud();
      return;
    }

    // 2. Click on Takeout waiting customer with ready ticket -> Serve!
    for (const cust of this.engine.customers) {
      if (cust.state === 'takeout_waiting' && Math.hypot(x - cust.x, y - cust.y) <= 32) {
        if (cust.ticketId) {
          const t = this.engine.tickets.find((tk) => tk.id === cust.ticketId && tk.status === 'ready');
          if (t) {
            this.engine.serveOrder(t.id, false);
            this.callbacks.onSyncHud();
            return;
          }
        }
      }
    }

    // 3. Click on Dining Tables (clean dirty table OR serve seated ready ticket)
    for (const tbl of this.engine.tables) {
      if (Math.hypot(x - tbl.x, y - tbl.y) <= 46) {
        if (tbl.dirty) {
          this.engine.cleanTable(tbl.id);
          this.callbacks.onSyncHud();
          return;
        }
        if (tbl.occupiedByCustomerId) {
          const readyTicket = this.engine.tickets.find(
            (t) => t.tableId === tbl.id && t.status === 'ready'
          );
          if (readyTicket) {
            this.engine.serveOrder(readyTicket.id, false);
            this.callbacks.onSyncHud();
            return;
          }
        }
        this.callbacks.onSelectStation('dining', { tableId: tbl.id });
        return;
      }
    }

    // 4. Register / Expo / Station focus
    const zone = this.hitTestStation(x, y);
    if (zone === 'register') {
      const taken = this.engine.takeOrder();
      if (!taken) {
        this.callbacks.onSelectStation('register');
      }
      this.callbacks.onSyncHud();
      return;
    }

    if (zone === 'expo') {
      const readyTicket = this.engine.tickets.find((t) => t.status === 'ready');
      if (readyTicket) {
        this.engine.serveOrder(readyTicket.id, false);
        this.callbacks.onSyncHud();
      } else {
        this.callbacks.onSelectStation('expo');
      }
      return;
    }

    if (zone) {
      this.callbacks.onSelectStation(zone);
    }
  }

  private findClickedSlot(
    slots: CookingSlot[],
    centerX: number,
    centerY: number,
    px: number,
    py: number
  ): CookingSlot | undefined {
    const spacing = 54;
    const startX = centerX - ((slots.length - 1) * spacing) / 2;
    for (let i = 0; i < slots.length; i++) {
      const sx = startX + i * spacing;
      if (Math.abs(px - sx) <= 24 && Math.abs(py - centerY) <= 32) {
        return slots[i];
      }
    }
    return undefined;
  }

  public update(_time: number, deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.animTime += dt;

    if (this.engine.day !== this.lastDaySeen) {
      this.lastDaySeen = this.engine.day;
      for (const p of this.popups) p.text.destroy();
      this.popups = [];
      this.particles = [];
    }

    if (this.engine.phase === 'playing') {
      this.engine.tick(dt);
    }

    while (this.engine.soundQueue.length > 0) {
      const snd = this.engine.soundQueue.shift();
      if (snd) soundManager.play(snd.type);
    }
    while (this.engine.feedbackQueue.length > 0) {
      const fb = this.engine.feedbackQueue.shift();
      if (fb) this.spawnPopup(fb.text, fb.color, fb.x, fb.y);
    }

    const sig = `${this.engine.equipmentLevels.marketing}_${this.engine.equipmentLevels.dining}`;
    if (sig !== this.lastVisualSignature) {
      this.lastVisualSignature = sig;
      this.rebuildDecorLayer();
    }

    this.renderStations();
    this.renderTablesAndEntities();
    this.renderAmbientLighting();
    this.updateParticles(dt);
    this.updatePopups(dt);

    this.hudSyncAcc += dt;
    if (this.hudSyncAcc >= 0.12) {
      this.hudSyncAcc = 0;
      this.callbacks.onSyncHud();
    }
  }

  private createGlowTextures(): void {
    const makeRadial = (key: string, r: number, g: number, b: number, size: number) => {
      if (this.textures.exists(key)) return;
      const canvasTex = this.textures.createCanvas(key, size, size);
      if (!canvasTex) return;
      const ctx = canvasTex.getContext();
      const half = size / 2;
      const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
      grad.addColorStop(0, `rgba(${r},${g},${b},0.55)`);
      grad.addColorStop(0.45, `rgba(${r},${g},${b},0.18)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      canvasTex.refresh();
    };
    makeRadial('glow_warm', 244, 162, 38, 256);
    makeRadial('glow_emerald', 16, 185, 129, 256);
    makeRadial('glow_amber_small', 251, 191, 36, 128);
  }

  private createAmbientGlowSprites(): void {
    const lampXs = [245, 430, 615, 800, 985];
    for (const lx of lampXs) {
      const sprite = this.add
        .image(lx, 170, 'glow_warm')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.32)
        .setScale(1.1);
      this.lampGlowSprites.push(sprite);

      // Counter warm pool
      const counterGlow = this.add
        .image(lx, 330, 'glow_amber_small')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.22)
        .setScale(1.3);
      this.lampGlowSprites.push(counterGlow);
    }

    this.expoGlowSprite = this.add
      .image(STATION_COORDS.expo.x, STATION_COORDS.expo.y, 'glow_emerald')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setScale(1.5, 0.7);
  }

  private renderAmbientLighting(): void {
    const g = this.lightOverlayLayer;
    g.clear();
    const hasReady = this.engine.tickets.some((t) => t.status === 'ready');
    if (this.expoGlowSprite) {
      const pulse = hasReady ? 0.35 + 0.2 * Math.sin(this.animTime * 6) : 0;
      this.expoGlowSprite.setAlpha(pulse);
    }
    if (!this.callbacks.isReducedMotion()) {
      for (let i = 0; i < this.lampGlowSprites.length; i++) {
        const base = i % 2 === 0 ? 0.32 : 0.22;
        this.lampGlowSprites[i].setAlpha(base + Math.sin(this.animTime * 2 + i) * 0.03);
      }
    }
  }

  private renderStations(): void {
    const g = this.stationLayer;
    g.clear();

    // 1. Walk-in Fridge (Brushed Steel + Glass Peek + Digital Temp)
    const fridgeTier = this.engine.equipmentLevels.storage ?? 1;
    const fX = STATION_COORDS.fridge.x;
    const fY = STATION_COORDS.fridge.y;
    g.fillStyle(0x0b0f14, 0.45);
    g.fillRoundedRect(fX - 55, fY - 40, 118, 102, 8);
    g.fillStyle(fridgeTier >= 3 ? 0x94a3b8 : 0x64748b, 1);
    g.fillRoundedRect(fX - 58, fY - 46, 116, 98, 8);
    g.fillStyle(0x475569, 1);
    g.fillRoundedRect(fX - 54, fY - 42, 108, 90, 6);
    g.lineStyle(2, this.hoveredZone === 'fridge' ? 0xf4a226 : 0xcbd5e1, 0.9);
    g.strokeRoundedRect(fX - 58, fY - 46, 116, 98, 8);
    // Double door seam & chrome handles
    g.lineStyle(2, 0x1e293b, 1);
    g.lineBetween(fX, fY - 40, fX, fY + 46);
    g.fillStyle(0xf8fafc, 1);
    g.fillRoundedRect(fX - 11, fY - 14, 5, 28, 2);
    g.fillRoundedRect(fX + 6, fY - 14, 5, 28, 2);
    // Glass window showing chilled stock
    g.fillStyle(0x0ea5e9, 0.18);
    g.fillRoundedRect(fX - 46, fY - 34, 30, 32, 3);
    g.fillRoundedRect(fX + 16, fY - 34, 30, 32, 3);
    const lowStock =
      (this.engine.inventory.steak ?? 0) < 4 || (this.engine.inventory.hoagie_roll ?? 0) < 4;
    if (lowStock) {
      g.fillStyle(0xef4444, 0.95);
      g.fillCircle(fX + 46, fY - 35, 8);
    }

    // 2. Prep & Whiz Station (Stainless + Maple Butcher Block + Heated Whiz Kettle)
    const pX = STATION_COORDS.prep.x;
    const pY = STATION_COORDS.prep.y;
    g.fillStyle(0x0b0f14, 0.4);
    g.fillRoundedRect(pX - 102, pY - 40, 212, 100, 8);
    g.fillStyle(0x475569, 1);
    g.fillRoundedRect(pX - 106, pY - 46, 212, 98, 8);
    g.fillStyle(0x334155, 1);
    g.fillRoundedRect(pX - 101, pY - 41, 202, 88, 6);
    g.lineStyle(2, this.hoveredZone === 'prep' ? 0xf4a226 : 0x94a3b8, 0.9);
    g.strokeRoundedRect(pX - 106, pY - 46, 212, 98, 8);
    // Maple Butcher Block
    g.fillStyle(0xd9a066, 1);
    g.fillRoundedRect(pX - 92, pY - 32, 68, 36, 4);
    g.lineStyle(1, 0x9c6631, 0.7);
    g.strokeRoundedRect(pX - 92, pY - 32, 68, 36, 4);
    // Bain-marie veggie & cheese pans
    g.fillStyle(0x22c55e, 0.9);
    g.fillRect(pX - 16, pY - 32, 18, 18); // Peppers
    g.fillStyle(0xef4444, 0.9);
    g.fillRect(pX + 6, pY - 32, 18, 18); // Tomatoes
    g.fillStyle(0xfef3c7, 0.95);
    g.fillRect(pX + 28, pY - 32, 18, 18); // White American
    // Steaming Copper/Brass Authentic Cheez Whiz Kettle
    g.fillStyle(0xb45309, 1);
    g.fillCircle(pX + 74, pY - 18, 18);
    g.fillStyle(0xf59e0b, 1);
    g.fillCircle(pX + 74, pY - 18, 13);
    g.fillStyle(0xfef08a, 0.65);
    g.fillCircle(pX + 71, pY - 21, 5);
    this.renderSlotRow(g, this.engine.prepSlots, pX - 10, pY + 18, 54);

    // 3. Flat-Top Grill (Stainless Steel + Pilot Glow + Seasoned Griddle Plate)
    const gX = STATION_COORDS.grill.x;
    const gY = STATION_COORDS.grill.y;
    const grillWidth = 144 + this.engine.grillSlots.length * 34;
    g.fillStyle(0x0b0f14, 0.45);
    g.fillRoundedRect(gX - grillWidth / 2 + 4, gY - 40, grillWidth, 102, 8);
    g.fillStyle(0x64748b, 1);
    g.fillRoundedRect(gX - grillWidth / 2, gY - 46, grillWidth, 98, 8);
    g.lineStyle(2, this.hoveredZone === 'grill' ? 0xf4a226 : 0xcbd5e1, 0.95);
    g.strokeRoundedRect(gX - grillWidth / 2, gY - 46, grillWidth, 98, 8);
    // Seasoned steel flat-top surface
    g.fillStyle(0x1e242c, 1);
    g.fillRoundedRect(gX - grillWidth / 2 + 10, gY - 36, grillWidth - 20, 74, 5);
    g.lineStyle(1, 0x475569, 0.8);
    g.strokeRoundedRect(gX - grillWidth / 2 + 10, gY - 36, grillWidth - 20, 74, 5);
    // Glowing amber/orange burner control knobs along front apron
    for (let kx = gX - grillWidth / 2 + 24; kx < gX + grillWidth / 2 - 18; kx += 28) {
      g.fillStyle(0xf97316, 0.9);
      g.fillCircle(kx, gY + 44, 3.5);
    }
    this.renderSlotRow(g, this.engine.grillSlots, gX, gY + 1, 54);

    // 4. Deep Fryer (Brushed Chrome + Golden Oil Vats)
    const frX = STATION_COORDS.fryer.x;
    const frY = STATION_COORDS.fryer.y;
    const fryerWidth = Math.max(154, 78 + this.engine.fryerSlots.length * 46);
    g.fillStyle(0x0b0f14, 0.45);
    g.fillRoundedRect(frX - fryerWidth / 2 + 4, frY - 40, fryerWidth, 102, 8);
    g.fillStyle(0x64748b, 1);
    g.fillRoundedRect(frX - fryerWidth / 2, frY - 46, fryerWidth, 98, 8);
    g.lineStyle(2, this.hoveredZone === 'fryer' ? 0xf4a226 : 0xcbd5e1, 0.95);
    g.strokeRoundedRect(frX - fryerWidth / 2, frY - 46, fryerWidth, 98, 8);
    this.renderSlotRow(g, this.engine.fryerSlots, frX, frY + 1, 54);

    // 5. Fountain Drink Dispenser
    const dX = STATION_COORDS.drinks.x;
    const dY = STATION_COORDS.drinks.y;
    g.fillStyle(0x0b0f14, 0.4);
    g.fillRoundedRect(dX - 51, dY - 40, 108, 100, 8);
    g.fillStyle(0x334155, 1);
    g.fillRoundedRect(dX - 54, dY - 46, 108, 98, 8);
    g.lineStyle(2, this.hoveredZone === 'drinks' ? 0xf4a226 : 0x94a3b8, 0.9);
    g.strokeRoundedRect(dX - 54, dY - 46, 108, 98, 8);
    // Illuminated soda flavor panels
    g.fillStyle(0xdc2626, 1);
    g.fillRoundedRect(dX - 40, dY - 34, 22, 26, 3);
    g.fillStyle(0x16a34a, 1);
    g.fillRoundedRect(dX - 11, dY - 34, 22, 26, 3);
    g.fillStyle(0xd97706, 1);
    g.fillRoundedRect(dX + 18, dY - 34, 22, 26, 3);
    // Chrome nozzles
    g.fillStyle(0xe2e8f0, 1);
    g.fillRect(dX - 31, dY - 8, 4, 6);
    g.fillRect(dX - 2, dY - 8, 4, 6);
    g.fillRect(dX + 27, dY - 8, 4, 6);
    this.renderSlotRow(g, this.engine.drinkSlots, dX, dY + 21, 42);

    // 6. Register / Brass & Touchscreen POS
    const rX = STATION_COORDS.register.x;
    const rY = STATION_COORDS.register.y;
    const queueWaiting = this.engine.customers.filter(
      (c) => c.state === 'queue_order' || c.state === 'entering'
    ).length;
    const regLevel = this.engine.equipmentLevels.register ?? 1;
    g.fillStyle(regLevel >= 2 ? 0x1e293b : 0x92400e, 1);
    g.fillRoundedRect(rX - 34, rY - 22, 68, 42, 6);
    g.lineStyle(2, queueWaiting > 0 ? 0xfbbf24 : 0xd99b26, 1);
    g.strokeRoundedRect(rX - 34, rY - 22, 68, 42, 6);
    g.fillStyle(queueWaiting > 0 ? 0xf59e0b : 0x38bdf8, 1);
    g.fillRoundedRect(rX - 24, rY - 16, 48, 18, 3);
    // Brass cash drawer lip
    g.fillStyle(0xf4a226, 1);
    g.fillRect(rX - 24, rY + 8, 48, 6);

    if (queueWaiting > 0) {
      this.registerPromptText.setText(`TAKE ORDER (${queueWaiting})`).setVisible(true);
    } else {
      this.registerPromptText.setVisible(false);
    }

    // 7. Expo / Heat-Lamp Pass-Through Counter
    const eX = STATION_COORDS.expo.x;
    const eY = STATION_COORDS.expo.y;
    const hasReadyTicket = this.engine.tickets.some((t) => t.status === 'ready');
    g.fillStyle(0xe2e8f0, 1);
    g.fillRoundedRect(eX - 140, eY - 19, 280, 36, 5);
    g.fillStyle(0xf4a226, 0.14); // warm heat-lamp glow on stainless shelf
    g.fillRoundedRect(eX - 134, eY - 15, 268, 28, 4);
    if (hasReadyTicket) {
      const pulse = 0.6 + 0.4 * Math.sin(this.animTime * 8);
      g.lineStyle(3.5, 0x10b981, pulse);
      g.strokeRoundedRect(eX - 142, eY - 21, 284, 40, 6);
    }

    const trayCount = this.engine.readyTray.length;
    this.trayCountText.setText(
      hasReadyTicket
        ? `ORDER READY! Click Expo (${trayCount} items)`
        : `Expo Heat Pass: ${trayCount} item${trayCount === 1 ? '' : 's'}`
    );
    const maxDraw = Math.min(8, trayCount);
    for (let i = 0; i < maxDraw; i++) {
      const rItem = this.engine.readyTray[i];
      const ix = eX - 114 + i * 32;
      const iy = eY - 2;
      if (rItem.station === 'drink') {
        g.fillStyle(0xdc2626, 1);
        g.fillRoundedRect(ix - 7, iy - 12, 14, 22, 3);
        g.fillStyle(0xfaf3e0, 1);
        g.fillRect(ix - 8, iy - 14, 16, 4);
        g.fillStyle(0x94a3b8, 1);
        g.fillRect(ix + 1, iy - 19, 2, 6); // straw
      } else if (rItem.station === 'fryer') {
        g.fillStyle(0x9e2a2b, 1);
        g.fillRoundedRect(ix - 11, iy - 5, 22, 14, 3);
        g.fillStyle(0xfbbf24, 1);
        g.fillRect(ix - 9, iy - 12, 18, 9);
      } else {
        // Philly paper wrap + golden cheesesteak cross-section!
        g.fillStyle(0xfef3c7, 1);
        g.fillRoundedRect(ix - 13, iy - 8, 26, 15, 5);
        g.fillStyle(0x78350f, 1);
        g.fillRect(ix - 10, iy - 4, 20, 6);
        g.fillStyle(rItem.menuItemId.includes('whiz') ? 0xf59e0b : 0xfef9c3, 1);
        g.fillRect(ix - 9, iy - 2, 18, 3);
      }
    }
  }

  private renderSlotRow(
    g: Phaser.GameObjects.Graphics,
    slots: CookingSlot[],
    centerX: number,
    centerY: number,
    spacing: number
  ): void {
    const startX = centerX - ((slots.length - 1) * spacing) / 2;
    const reducedMotion = this.callbacks.isReducedMotion();

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const sx = startX + i * spacing;

      if (slot.station === 'fryer') {
        // Golden bubbling oil vat
        g.fillStyle(0xb45309, 1);
        g.fillRoundedRect(sx - 21, centerY - 23, 42, 46, 6);
        g.fillStyle(0xf59e0b, 0.85);
        g.fillRoundedRect(sx - 18, centerY - 20, 36, 40, 4);
        g.lineStyle(1.5, 0xfef08a, 0.65);
        g.strokeRoundedRect(sx - 21, centerY - 23, 42, 46, 6);
      } else {
        g.fillStyle(0x0f172a, 0.72);
        g.fillRoundedRect(sx - 21, centerY - 23, 42, 46, 6);
        g.lineStyle(1.5, 0x475569, 0.85);
        g.strokeRoundedRect(sx - 21, centerY - 23, 42, 46, 6);
      }

      if (slot.status === 'empty') continue;

      const progress = Math.min(1, slot.elapsedSec / Math.max(0.1, slot.cookDurationSec));

      if (slot.status === 'burned') {
        g.fillStyle(0x111827, 1);
        g.fillRoundedRect(sx - 15, centerY - 10, 30, 18, 5);
        g.lineStyle(2, 0xef4444, 1);
        g.strokeRoundedRect(sx - 15, centerY - 10, 30, 18, 5);
        if (!reducedMotion && Math.random() < 0.28) {
          this.spawnParticle(sx, centerY - 12, 0x374151, 5);
        }
      } else if (slot.station === 'grill') {
        const item = slot.menuItemId ? getMenuItemById(slot.menuItemId) : undefined;
        const meatColor =
          progress < 0.45 ? 0xb91c1c : progress < 0.85 ? 0x92400e : 0x6b3211;
        // Sizzle aura
        g.fillStyle(0xf97316, 0.22);
        g.fillEllipse(sx, centerY, 34, 22);
        if (item?.category === 'burger') {
          g.fillStyle(meatColor, 1);
          g.fillCircle(sx, centerY - 2, 13);
        } else {
          // Ribeye steak strips + caramelized peppers/onions
          g.fillStyle(meatColor, 1);
          g.fillRoundedRect(sx - 15, centerY - 9, 30, 16, 4);
          g.fillStyle(0x22c55e, 0.9);
          g.fillCircle(sx - 6, centerY - 4, 2.5);
          g.fillStyle(0xfef3c7, 0.9);
          g.fillCircle(sx + 5, centerY + 1, 2.5);
        }
        if (slot.status === 'needs_finish') {
          g.fillStyle(0xfbbf24, 0.9);
          g.fillRect(sx - 11, centerY - 3, 22, 4);
        }
        if (slot.seasoned) {
          g.fillStyle(0x4ade80, 1);
          g.fillCircle(sx + 10, centerY - 7, 3);
        }
        if (!reducedMotion && Math.random() < 0.26) {
          this.spawnParticle(sx + (Math.random() - 0.5) * 18, centerY - 10, 0xf1f5f9, 3);
        }
      } else if (slot.station === 'fryer') {
        // Wire basket + golden fries
        g.fillStyle(slot.status === 'ready' ? 0xfbbf24 : 0xfde68a, 1);
        g.fillRoundedRect(sx - 13, centerY - 12, 26, 20, 4);
        g.lineStyle(1.5, 0xe2e8f0, 0.8);
        g.strokeRoundedRect(sx - 14, centerY - 13, 28, 22, 4);
        // Basket handle
        g.fillStyle(0x9e2a2b, 1);
        g.fillRect(sx - 3, centerY - 21, 6, 8);
        if (!reducedMotion && Math.random() < 0.3) {
          this.spawnParticle(sx + (Math.random() - 0.5) * 18, centerY - 4, 0xfef08a, 2.5);
        }
      } else if (slot.station === 'prep') {
        g.fillStyle(0xfef3c7, 1);
        g.fillRoundedRect(sx - 14, centerY - 7, 28, 14, 5);
        g.fillStyle(0x22c55e, 1);
        g.fillRect(sx - 10, centerY - 2, 20, 4);
      } else if (slot.station === 'drink') {
        g.fillStyle(0xef4444, 1);
        g.fillRoundedRect(sx - 8, centerY - 12, 16, 20, 3);
      }

      const barW = 36;
      g.fillStyle(0x020617, 0.92);
      g.fillRect(sx - barW / 2, centerY + 15, barW, 6);

      if (slot.status === 'cooking') {
        g.fillStyle(0x38bdf8, 1);
        g.fillRect(sx - barW / 2, centerY + 15, barW * progress, 6);
      } else if (slot.status === 'needs_finish' || slot.status === 'ready') {
        const burnElapsed = Math.max(0, slot.elapsedSec - slot.cookDurationSec);
        const burnRatio = Math.min(1, burnElapsed / Math.max(1, slot.burnGraceSec));
        const col =
          slot.status === 'needs_finish'
            ? 0xf4a226
            : burnRatio > 0.65
            ? 0xef4444
            : 0x10b981;
        g.fillStyle(col, 1);
        g.fillRect(sx - barW / 2, centerY + 15, barW * (1 - burnRatio), 6);

        const pulse = 0.55 + 0.45 * Math.sin(this.animTime * 8);
        g.lineStyle(2.5, col, pulse);
        g.strokeRoundedRect(sx - 22, centerY - 24, 44, 48, 6);
      }
    }
  }

  private renderTablesAndEntities(): void {
    const g = this.entityLayer;
    g.clear();

    const activeTableIds = new Set<number>();
    for (const tbl of this.engine.tables) {
      activeTableIds.add(tbl.id);
      this.drawTable(g, tbl);
    }
    for (const [tid, lbl] of this.tableLabels.entries()) {
      if (!activeTableIds.has(tid)) {
        lbl.destroy();
        this.tableLabels.delete(tid);
      }
    }

    const activeCustIds = new Set<string>();
    for (const cust of this.engine.customers) {
      activeCustIds.add(cust.id);
      this.drawCustomer(g, cust);
    }
    for (const [cid, lbl] of this.customerLabels.entries()) {
      if (!activeCustIds.has(cid)) {
        lbl.destroy();
        this.customerLabels.delete(cid);
      }
    }

    const activeEmpIds = new Set<string>();
    for (const emp of this.engine.employees) {
      activeEmpIds.add(emp.id);
      this.drawEmployee(g, emp);
    }
    for (const [eid, lbl] of this.employeeLabels.entries()) {
      if (!activeEmpIds.has(eid)) {
        lbl.destroy();
        this.employeeLabels.delete(eid);
      }
    }
  }

  private drawTable(g: Phaser.GameObjects.Graphics, tbl: TableState): void {
    const diningTier = this.engine.equipmentLevels.dining ?? 1;

    // Ground shadow
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(tbl.x - 42, tbl.y - 19, 88, 46, 10);

    // Tufted crimson leather booth benches / chairs (richer gold trim at Lv 2+)
    g.fillStyle(diningTier >= 2 ? 0x9e2a2b : 0x741c1d, 1);
    g.fillRoundedRect(tbl.x - 44, tbl.y - 16, 14, 32, 5);
    g.fillRoundedRect(tbl.x + 30, tbl.y - 16, 14, 32, 5);
    g.lineStyle(1, 0xf4a226, diningTier >= 2 ? 0.65 : 0.35);
    g.strokeRoundedRect(tbl.x - 44, tbl.y - 16, 14, 32, 5);
    g.strokeRoundedRect(tbl.x + 30, tbl.y - 16, 14, 32, 5);

    // Rich Walnut Diner Tabletop with Brass Rim
    g.fillStyle(diningTier >= 2 ? 0x6f3f1f : 0x85583a, 1);
    g.fillRoundedRect(tbl.x - 29, tbl.y - 23, 58, 46, 8);
    g.lineStyle(2, tbl.dirty ? 0x38bdf8 : 0xd99b26, tbl.dirty ? 0.95 : 0.65);
    g.strokeRoundedRect(tbl.x - 29, tbl.y - 23, 58, 46, 8);

    // Condiment caddy (ketchup + mustard)
    g.fillStyle(0xdc2626, 1);
    g.fillCircle(tbl.x - 16, tbl.y - 12, 3);
    g.fillStyle(0xfbbf24, 1);
    g.fillCircle(tbl.x - 10, tbl.y - 12, 3);

    if (tbl.dirty) {
      g.fillStyle(0xe2e8f0, 0.92);
      g.fillCircle(tbl.x - 4, tbl.y + 4, 8);
      g.fillStyle(0xfef08a, 0.9);
      g.fillRect(tbl.x + 6, tbl.y - 4, 11, 10);
    } else if (tbl.occupiedByCustomerId) {
      const cust = this.engine.customers.find((c) => c.id === tbl.occupiedByCustomerId);
      if (cust?.state === 'eating') {
        g.fillStyle(0xfef3c7, 1);
        g.fillRoundedRect(tbl.x - 12, tbl.y - 2, 26, 13, 4);
        g.fillStyle(0x78350f, 1);
        g.fillRect(tbl.x - 9, tbl.y + 2, 18, 5);
      }
    }

    let lbl = this.tableLabels.get(tbl.id);
    if (!lbl) {
      lbl = this.add
        .text(tbl.x, tbl.y + 32, '', {
          fontFamily: 'Inter, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#E2E8F0',
          backgroundColor: '#11161d',
          padding: { x: 5, y: 1 },
        })
        .setOrigin(0.5);
      this.labelLayer.add(lbl);
      this.tableLabels.set(tbl.id, lbl);
    }
    lbl.setPosition(tbl.x, tbl.y + 32);
    if (tbl.dirty) {
      lbl.setText(`T${tbl.id} • BUS TABLE`).setColor('#38BDF8');
    } else {
      lbl.setText(`T${tbl.id}`).setColor('#FDE68A');
    }
  }

  private drawCustomer(g: Phaser.GameObjects.Graphics, cust: CustomerEntity): void {
    const isMoving = Math.hypot(cust.targetX - cust.x, cust.targetY - cust.y) > 4;
    const bob =
      isMoving && !this.callbacks.isReducedMotion()
        ? Math.sin(this.animTime * 14 + cust.x) * 2.5
        : 0;

    const cx = cust.x;
    const cy = cust.y + bob;
    const shirtHex = parseInt(cust.shirtColor.replace('#', ''), 16) || 0x3b82f6;

    // Shadow
    g.fillStyle(0x000000, 0.38);
    g.fillEllipse(cust.x, cust.y + 17, 26, 10);

    // Legs / Shoes
    g.fillStyle(0x1e293b, 1);
    g.fillRoundedRect(cx - 8, cy + 12, 6, 7, 2);
    g.fillRoundedRect(cx + 2, cy + 12, 6, 7, 2);

    // Jacket / Shirt
    g.fillStyle(shirtHex, 1);
    g.fillRoundedRect(cx - 12, cy - 3, 24, 17, 6);
    // Collar highlight
    g.fillStyle(0xffffff, 0.2);
    g.fillRect(cx - 5, cy - 3, 10, 3);

    // Head
    g.fillStyle(0xf1c27d, 1);
    g.fillCircle(cx, cy - 12, 10);

    // Archetype headwear
    if (cust.typeId === 'construction') {
      g.fillStyle(0xfbbf24, 1);
      g.fillEllipse(cx, cy - 20, 23, 9);
      g.fillRect(cx - 8, cy - 24, 16, 4);
    } else if (cust.typeId === 'foodie') {
      // Crimson Philly cap!
      g.fillStyle(0x9e2a2b, 1);
      g.fillEllipse(cx, cy - 19, 20, 8);
      g.fillStyle(0xfaf3e0, 1);
      g.fillCircle(cx, cy - 20, 2.5);
    } else {
      g.fillStyle(0x27272a, 1);
      g.fillEllipse(cx, cy - 19, 17, 7);
    }

    // Eyes
    g.fillStyle(0x111827, 1);
    g.fillCircle(cx - 3.5, cy - 12, 1.4);
    g.fillCircle(cx + 3.5, cy - 12, 1.4);

    // Patience gauge
    const isWaiting =
      cust.state === 'queue_order' ||
      cust.state === 'seated_waiting' ||
      cust.state === 'takeout_waiting';
    if (isWaiting) {
      const ratio = Math.max(0, Math.min(1, cust.patienceLeftSec / cust.patienceMaxSec));
      const barCol = ratio > 0.5 ? 0x10b981 : ratio > 0.25 ? 0xf59e0b : 0xef4444;
      g.fillStyle(0x0f172a, 0.92);
      g.fillRect(cx - 17, cy - 31, 34, 5);
      g.fillStyle(barCol, 1);
      g.fillRect(cx - 17, cy - 31, 34 * ratio, 5);
    }

    let lbl = this.customerLabels.get(cust.id);
    if (!lbl) {
      lbl = this.add
        .text(cx, cy - 41, '', {
          fontFamily: 'Inter, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#FAF3E0',
          backgroundColor: '#161b22',
          padding: { x: 5, y: 1 },
        })
        .setOrigin(0.5);
      this.labelLayer.add(lbl);
      this.customerLabels.set(cust.id, lbl);
    }
    const ticket = cust.ticketId
      ? this.engine.tickets.find((t) => t.id === cust.ticketId)
      : undefined;
    const tag =
      ticket && ticket.status === 'ready'
        ? `#${ticket.ticketNumber} SERVE!`
        : ticket
        ? `#${ticket.ticketNumber}`
        : cust.isRegular
        ? cust.name.split(' ')[0]
        : 'Order';
    lbl.setPosition(cx, cy - 41).setText(tag);
    lbl.setColor(ticket?.status === 'ready' ? '#34D399' : '#FAF3E0');
  }

  private drawEmployee(g: Phaser.GameObjects.Graphics, emp: HiredEmployee): void {
    const bob = !this.callbacks.isReducedMotion() ? Math.sin(this.animTime * 12 + emp.x) * 1.5 : 0;
    const ex = emp.x;
    const ey = emp.y + bob;
    const colHex = parseInt(emp.color.replace('#', ''), 16) || 0x10b981;

    g.fillStyle(0x000000, 0.38);
    g.fillEllipse(emp.x, emp.y + 17, 26, 10);

    // Uniform & Crisp Cream Apron
    g.fillStyle(colHex, 1);
    g.fillRoundedRect(ex - 12, ey - 3, 24, 19, 6);
    g.fillStyle(0xfaf3e0, 0.95);
    g.fillRect(ex - 8, ey + 2, 16, 13);
    g.lineStyle(1, 0x9e2a2b, 0.8);
    g.lineBetween(ex - 8, ey + 2, ex + 8, ey + 2);

    // Head & Crew Cap
    g.fillStyle(0xe0ac69, 1);
    g.fillCircle(ex, ey - 12, 10);
    g.fillStyle(0x9e2a2b, 1);
    g.fillRoundedRect(ex - 10, ey - 22, 20, 8, 3);
    g.fillStyle(0xf4a226, 1);
    g.fillCircle(ex, ey - 18, 2);

    let lbl = this.employeeLabels.get(emp.id);
    if (!lbl) {
      lbl = this.add
        .text(ex, ey - 33, emp.name.split(' ')[0], {
          fontFamily: 'Inter, sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#FDE68A',
          backgroundColor: '#11161d',
          padding: { x: 5, y: 1 },
        })
        .setOrigin(0.5);
      this.labelLayer.add(lbl);
      this.employeeLabels.set(emp.id, lbl);
    }
    lbl.setPosition(ex, ey - 33);
  }

  private spawnParticle(x: number, y: number, color: number, r: number): void {
    if (this.particles.length > 70) return;
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 14,
      vy: -22 - Math.random() * 18,
      r,
      color,
      alpha: 0.75,
      life: 0.75,
    });
  }

  private updateParticles(dt: number): void {
    const g = this.particleLayer;
    g.clear();
    if (this.callbacks.isReducedMotion()) {
      this.particles = [];
      return;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = p.life * 0.9;
      g.fillStyle(p.color, p.alpha);
      g.fillCircle(p.x, p.y, p.r);
    }
  }

  private spawnPopup(text: string, color: string, x: number, y: number): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'Inter, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color,
        stroke: '#0F172A',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(50);

    this.popups.push({
      text: t,
      vy: this.callbacks.isReducedMotion() ? 0 : -28,
      life: 1.5,
    });
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.text.destroy();
        this.popups.splice(i, 1);
        continue;
      }
      p.text.y += p.vy * dt;
      p.text.setAlpha(Math.min(1, p.life * 1.4));
    }
  }
}
