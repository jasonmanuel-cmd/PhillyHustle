import {
  ACHIEVEMENTS,
  BRANDING,
  CUSTOMER_TYPES,
  EMPLOYEE_ROLES,
  EQUIPMENT_CATEGORIES,
  GAME_EVENTS,
  INGREDIENTS,
  MENU_ITEMS,
  NAMED_REGULARS,
  STAGES,
  getEquipmentLevelConfig,
  getIngredientById,
  getMenuItemById,
  getSupplierById,
} from './configLoader';
import { SAVE_VERSION } from './SaveManager';
import {
  ActiveDayModifiers,
  CookingSlot,
  CustomerEntity,
  DailyLedger,
  GameEventChoice,
  GameEventConfig,
  GameMode,
  GamePhase,
  HiredEmployee,
  MenuItemConfig,
  OrderTicket,
  ReadyTrayItem,
  SaveStateV1,
  SimulationStats,
  SoundTriggerEvent,
  TableState,
  WorldFeedbackEvent,
} from './types';

export const SHIFT_START_MINUTE = 10 * 60 + 30; // 10:30 AM
export const SHIFT_END_MINUTE = 15 * 60; // 3:00 PM (270 mins)
export const NORMAL_SHIFT_DURATION_SEC = 105; // ~1m 45s per shift at 1x speed
export const LUNCH_RUSH_DURATION_SEC = 150; // 2m 30s timed rush

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const STATION_COORDS = {
  entrance: { x: 110, y: 615 },
  queueBase: { x: 225, y: 490 },
  register: { x: 245, y: 345 },
  fridge: { x: 115, y: 175 },
  prep: { x: 350, y: 175 },
  grill: { x: 615, y: 175 },
  fryer: { x: 900, y: 175 },
  drinks: { x: 1090, y: 175 },
  expo: { x: 615, y: 345 },
  takeout: { x: 935, y: 345 },
};

const TABLE_COORDS: Array<{ x: number; y: number }> = [
  { x: 400, y: 475 },
  { x: 575, y: 475 },
  { x: 750, y: 475 },
  { x: 925, y: 475 },
  { x: 400, y: 600 },
  { x: 575, y: 600 },
  { x: 750, y: 600 },
  { x: 925, y: 600 },
  { x: 1085, y: 475 },
  { x: 1085, y: 600 },
];

export class SimulationEngine {
  public mode: GameMode = 'career';
  public phase: GamePhase = 'title';
  public day = 1;
  public cash = 320;
  public reputation = 60; // 0..100
  public stage = 1;
  public speedMultiplier = 1; // 1 or 2

  public selectedSupplierId = 'valley_wholesale';
  public inventory: Record<string, number> = {};
  public equipmentLevels: Record<string, number> = {
    grill: 1,
    fryer: 1,
    register: 1,
    dining: 1,
    storage: 1,
    prep: 1,
    marketing: 1,
  };
  public employees: HiredEmployee[] = [];
  public unlockedAchievements: string[] = [];
  public ledgerHistory: DailyLedger[] = [];
  public stats: SimulationStats = {
    totalOrdersServed: 0,
    totalRevenue: 0,
    highestDailyRevenue: 0,
    highestDailyProfit: 0,
    bestPerfectStreak: 0,
    currentPerfectStreak: 0,
    fastestOrderSec: null,
    upgradesPurchased: 0,
    totalTips: 0,
  };
  public ownerOverrides = {
    promoMessage: BRANDING.rewardsConfig.promoBanner,
    difficultyMultiplier: 1.0,
    disabledMenuIds: [] as string[],
    realRewardsEnabled: false,
  };

  // Shift-local state
  public shiftElapsedSec = 0;
  public shiftDurationSec = NORMAL_SHIFT_DURATION_SEC;
  public nextCustomerTimerSec = 2.0;
  public nextTicketSeq = 1;
  public tickets: OrderTicket[] = [];
  public customers: CustomerEntity[] = [];
  public tables: TableState[] = [];
  public grillSlots: CookingSlot[] = [];
  public fryerSlots: CookingSlot[] = [];
  public prepSlots: CookingSlot[] = [];
  public drinkSlots: CookingSlot[] = [];
  public readyTray: ReadyTrayItem[] = [];
  public activeEvent: GameEventConfig | null = null;
  public dayModifiers: ActiveDayModifiers = {
    trafficMult: 1,
    patienceMult: 1,
    cookSpeedMult: 1,
    tipBonus: 0,
  };
  public currentLedger: DailyLedger = this.createEmptyLedger(1);

  // Ephemeral output queues for Phaser / React UI
  public feedbackQueue: WorldFeedbackEvent[] = [];
  public soundQueue: SoundTriggerEvent[] = [];

  private uidCounter = 1;

  constructor(initialMode: GameMode = 'career') {
    this.startNewGame(initialMode, false);
  }

  private nextId(prefix: string): string {
    this.uidCounter += 1;
    return `${prefix}_${this.uidCounter}`;
  }

  private createEmptyLedger(day: number): DailyLedger {
    return {
      day,
      ordersCompleted: 0,
      ordersMissed: 0,
      perfectOrders: 0,
      grossRevenue: 0,
      tipsEarned: 0,
      foodCost: 0,
      wagesCost: 0,
      rentAndUtilities: 0,
      maintenanceCost: 0,
      wasteCost: 0,
      eventDeltaCash: 0,
      netProfit: 0,
    };
  }

  public startNewGame(mode: GameMode, enterPlaying = true): void {
    this.mode = mode;
    this.day = 1;
    this.reputation = 62;
    this.stage = mode === 'sandbox' ? 6 : 1;
    this.selectedSupplierId = 'valley_wholesale';
    this.unlockedAchievements = [];
    this.ledgerHistory = [];
    this.employees = [];
    this.stats = {
      totalOrdersServed: 0,
      totalRevenue: 0,
      highestDailyRevenue: 0,
      highestDailyProfit: 0,
      bestPerfectStreak: 0,
      currentPerfectStreak: 0,
      fastestOrderSec: null,
      upgradesPurchased: 0,
      totalTips: 0,
    };

    if (mode === 'hundred_challenge') {
      this.cash = 100;
    } else if (mode === 'sandbox') {
      this.cash = 99999;
    } else if (mode === 'lunch_rush') {
      this.cash = 450;
    } else {
      this.cash = 320;
    }

    const baseLevel = mode === 'sandbox' ? 3 : mode === 'lunch_rush' ? 2 : 1;
    this.equipmentLevels = {
      grill: baseLevel,
      fryer: baseLevel,
      register: baseLevel,
      dining: baseLevel,
      storage: baseLevel,
      prep: baseLevel,
      marketing: mode === 'sandbox' ? 3 : 1,
    };

    // Phil Mode starts with Maria (husband-and-wife team!)
    if (mode === 'phil_mode') {
      const maria = EMPLOYEE_ROLES.find((r) => r.id === 'wife_partner');
      if (maria) {
        this.employees.push({
          id: this.nextId('emp'),
          roleId: maria.id,
          name: maria.name,
          role: maria.role,
          trainingLevel: 1,
          speed: maria.speed,
          accuracy: maria.accuracy,
          dailyWage: maria.dailyWage,
          color: maria.color,
          x: STATION_COORDS.register.x,
          y: STATION_COORDS.register.y + 35,
          targetX: STATION_COORDS.register.x,
          targetY: STATION_COORDS.register.y + 35,
          currentTask: null,
          taskTimer: 0,
        });
      }
    }

    // Starting pantry stock
    this.inventory = {};
    for (const ing of INGREDIENTS) {
      if (mode === 'sandbox') {
        this.inventory[ing.id] = 60;
      } else if (mode === 'hundred_challenge') {
        this.inventory[ing.id] = ing.id === 'steak' || ing.id === 'hoagie_roll' ? 14 : 12;
      } else {
        this.inventory[ing.id] = 18;
      }
    }

    this.setupDayState();
    this.phase = enterPlaying ? 'playing' : 'title';
  }

  public loadFromSave(save: SaveStateV1): void {
    this.mode = save.mode;
    this.day = save.day;
    this.cash = save.cash;
    this.reputation = save.reputation;
    this.stage = save.stage;
    this.selectedSupplierId = save.selectedSupplierId || 'valley_wholesale';
    this.inventory = { ...save.inventory };
    this.equipmentLevels = { ...save.equipmentLevels };
    this.employees = save.employees.map((e) => ({ ...e }));
    this.unlockedAchievements = [...save.unlockedAchievements];
    this.stats = { ...save.stats };
    this.ledgerHistory = save.ledgerHistory.map((l) => ({ ...l }));
    if (save.ownerOverrides) {
      this.ownerOverrides = {
        ...this.ownerOverrides,
        ...save.ownerOverrides,
      };
    }
    this.setupDayState();
    this.phase = 'playing';
  }

  public toSaveState(): SaveStateV1 {
    return {
      version: SAVE_VERSION,
      mode: this.mode,
      day: this.day,
      cash: round2(this.cash),
      reputation: round2(this.reputation),
      stage: this.stage,
      selectedSupplierId: this.selectedSupplierId,
      inventory: { ...this.inventory },
      equipmentLevels: { ...this.equipmentLevels },
      employees: this.employees.map((e) => ({ ...e })),
      unlockedAchievements: [...this.unlockedAchievements],
      stats: { ...this.stats },
      ledgerHistory: [...this.ledgerHistory],
      ownerOverrides: { ...this.ownerOverrides },
      savedAtIso: new Date().toISOString(),
    };
  }

  public setupDayState(): void {
    this.shiftElapsedSec = 0;
    this.shiftDurationSec =
      this.mode === 'lunch_rush' ? LUNCH_RUSH_DURATION_SEC : NORMAL_SHIFT_DURATION_SEC;
    this.nextCustomerTimerSec = 1.4;
    this.nextTicketSeq = 1;
    this.tickets = [];
    this.customers = [];
    this.readyTray = [];
    this.activeEvent = null;
    this.dayModifiers = {
      trafficMult: 1,
      patienceMult: 1,
      cookSpeedMult: 1,
      tipBonus: 0,
    };
    this.currentLedger = this.createEmptyLedger(this.day);

    // Build tables from dining upgrade
    const diningCfg = getEquipmentLevelConfig('dining', this.equipmentLevels.dining ?? 1);
    const numTables = diningCfg.tables ?? 4;
    this.tables = [];
    for (let i = 0; i < numTables; i++) {
      const coord = TABLE_COORDS[i] ?? { x: 400 + i * 90, y: 600 };
      this.tables.push({
        id: i + 1,
        occupiedByCustomerId: null,
        dirty: false,
        x: coord.x,
        y: coord.y,
      });
    }

    // Build cooking slots
    const grillCfg = getEquipmentLevelConfig('grill', this.equipmentLevels.grill ?? 1);
    const fryerCfg = getEquipmentLevelConfig('fryer', this.equipmentLevels.fryer ?? 1);
    this.grillSlots = this.makeSlots('grill', grillCfg.slots ?? 2, grillCfg.burnGraceSec ?? 5);
    this.fryerSlots = this.makeSlots('fryer', fryerCfg.slots ?? 1, fryerCfg.burnGraceSec ?? 5);
    this.prepSlots = this.makeSlots('prep', 2, 999);
    this.drinkSlots = this.makeSlots('drink', 2, 999);

    // Reset employee positions
    for (const emp of this.employees) {
      emp.currentTask = null;
      emp.taskTimer = 0;
    }
  }

  private makeSlots(
    station: CookingSlot['station'],
    count: number,
    burnGraceSec: number
  ): CookingSlot[] {
    return Array.from({ length: count }, (_, idx) => ({
      id: `${station}_${idx}`,
      station,
      index: idx,
      status: 'empty',
      menuItemId: null,
      ticketId: null,
      elapsedSec: 0,
      cookDurationSec: 5,
      burnGraceSec,
      cheeseApplied: 'none',
      seasoned: false,
    }));
  }

  public getUnlockedMenuItems(): MenuItemConfig[] {
    return MENU_ITEMS.filter(
      (item) =>
        item.unlockStage <= this.stage &&
        !this.ownerOverrides.disabledMenuIds.includes(item.id)
    );
  }

  public getOrderableMenuItems(): MenuItemConfig[] {
    const unlocked = this.getUnlockedMenuItems();
    const inStock = unlocked.filter((m) => this.hasIngredientsFor(m.id));
    return inStock.length > 0 ? inStock : [];
  }

  public getStorageCapacity(): number {
    const storageCfg = getEquipmentLevelConfig('storage', this.equipmentLevels.storage ?? 1);
    return storageCfg.capacityPerIngredient ?? 25;
  }

  public getIngredientUnitCost(ingredientId: string): number {
    const ing = getIngredientById(ingredientId);
    if (!ing) return 1;
    const supplier = getSupplierById(this.selectedSupplierId);
    return round2((ing.baseCost / ing.packSize) * supplier.costMultiplier);
  }

  public hasIngredientsFor(menuItemId: string): boolean {
    if (this.mode === 'sandbox') return true;
    const item = getMenuItemById(menuItemId);
    if (!item) return false;
    for (const [ingId, qty] of Object.entries(item.ingredients)) {
      if ((this.inventory[ingId] ?? 0) < qty) {
        return false;
      }
    }
    return true;
  }

  private deductIngredientsFor(menuItemId: string): number {
    const item = getMenuItemById(menuItemId);
    if (!item) return 0;
    let totalCost = 0;
    for (const [ingId, qty] of Object.entries(item.ingredients)) {
      if (this.mode !== 'sandbox') {
        const current = this.inventory[ingId] ?? 0;
        this.inventory[ingId] = Math.max(0, current - qty);
      }
      totalCost += this.getIngredientUnitCost(ingId) * qty;
    }
    totalCost = round2(totalCost);
    this.currentLedger.foodCost = round2(this.currentLedger.foodCost + totalCost);
    return totalCost;
  }

  public buyIngredientPack(ingredientId: string, packs = 1): { ok: boolean; reason?: string } {
    const ing = getIngredientById(ingredientId);
    if (!ing) return { ok: false, reason: 'Unknown ingredient' };
    const supplier = getSupplierById(this.selectedSupplierId);
    const cap = this.getStorageCapacity();
    const current = this.inventory[ingredientId] ?? 0;
    if (current >= cap) {
      return { ok: false, reason: 'Storage full! Upgrade Fridge/Storage.' };
    }
    const totalCost = round2(ing.baseCost * supplier.costMultiplier * packs);
    if (this.mode !== 'sandbox' && this.cash < totalCost) {
      return { ok: false, reason: 'Not enough cash.' };
    }
    if (this.mode !== 'sandbox') {
      this.cash = round2(this.cash - totalCost);
    }
    this.inventory[ingredientId] = Math.min(cap, current + ing.packSize * packs);
    this.soundQueue.push({ type: 'cash_register' });
    return { ok: true };
  }

  public autoRestockEssential(): { spent: number; packsBought: number } {
    const cap = this.getStorageCapacity();
    const targetLevel = Math.min(cap, 18);
    let spent = 0;
    let packsBought = 0;
    for (const ing of INGREDIENTS) {
      const current = this.inventory[ing.id] ?? 0;
      if (current < targetLevel) {
        const res = this.buyIngredientPack(ing.id, 1);
        if (res.ok) {
          const supplier = getSupplierById(this.selectedSupplierId);
          spent = round2(spent + ing.baseCost * supplier.costMultiplier);
          packsBought += 1;
        }
      }
    }
    return { spent, packsBought };
  }

  public purchaseUpgrade(categoryId: string): { ok: boolean; reason?: string } {
    const cat = EQUIPMENT_CATEGORIES.find((c) => c.id === categoryId);
    if (!cat) return { ok: false, reason: 'Invalid upgrade category' };
    const currentLevel = this.equipmentLevels[categoryId] ?? 1;
    const nextCfg = cat.levels.find((l) => l.level === currentLevel + 1);
    if (!nextCfg) return { ok: false, reason: 'Already at max level' };
    if (this.stage < nextCfg.unlockStage && this.mode !== 'sandbox') {
      return { ok: false, reason: `Requires Stage ${nextCfg.unlockStage}` };
    }
    if (this.mode !== 'sandbox' && this.cash < nextCfg.cost) {
      return { ok: false, reason: `Need $${nextCfg.cost.toFixed(2)}` };
    }
    if (this.mode !== 'sandbox') {
      this.cash = round2(this.cash - nextCfg.cost);
    }
    this.equipmentLevels[categoryId] = nextCfg.level;
    this.stats.upgradesPurchased += 1;
    this.soundQueue.push({ type: 'upgrade' });
    this.checkAchievements();
    return { ok: true };
  }

  public hireEmployee(roleId: string): { ok: boolean; reason?: string } {
    if (this.mode === 'phil_mode') {
      return { ok: false, reason: 'Phil Mode is husband-and-wife only!' };
    }
    const roleCfg = EMPLOYEE_ROLES.find((r) => r.id === roleId);
    if (!roleCfg || roleCfg.philModeOnly) {
      return { ok: false, reason: 'Unavailable role' };
    }
    if (this.employees.some((e) => e.roleId === roleId)) {
      return { ok: false, reason: 'Already hired!' };
    }
    if (this.stage < roleCfg.unlockStage && this.mode !== 'sandbox') {
      return { ok: false, reason: `Unlocks at Stage ${roleCfg.unlockStage}` };
    }
    if (this.mode !== 'sandbox' && this.cash < roleCfg.hireCost) {
      return { ok: false, reason: `Need $${roleCfg.hireCost}` };
    }
    if (this.mode !== 'sandbox') {
      this.cash = round2(this.cash - roleCfg.hireCost);
    }
    this.employees.push({
      id: this.nextId('emp'),
      roleId: roleCfg.id,
      name: roleCfg.name,
      role: roleCfg.role,
      trainingLevel: 1,
      speed: roleCfg.speed,
      accuracy: roleCfg.accuracy,
      dailyWage: roleCfg.dailyWage,
      color: roleCfg.color,
      x: STATION_COORDS.expo.x,
      y: STATION_COORDS.expo.y - 40,
      targetX: STATION_COORDS.expo.x,
      targetY: STATION_COORDS.expo.y - 40,
      currentTask: null,
      taskTimer: 0,
    });
    this.soundQueue.push({ type: 'upgrade' });
    this.checkAchievements();
    return { ok: true };
  }

  public trainEmployee(empId: string): { ok: boolean; reason?: string } {
    const emp = this.employees.find((e) => e.id === empId);
    if (!emp) return { ok: false, reason: 'Employee not found' };
    if (emp.trainingLevel >= 3) return { ok: false, reason: 'Max training level' };
    const cost = 75 * emp.trainingLevel;
    if (this.mode !== 'sandbox' && this.cash < cost) {
      return { ok: false, reason: `Need $${cost}` };
    }
    if (this.mode !== 'sandbox') {
      this.cash = round2(this.cash - cost);
    }
    emp.trainingLevel += 1;
    emp.speed = round2(emp.speed + 0.18);
    emp.accuracy = Math.min(1, round2(emp.accuracy + 0.02));
    this.soundQueue.push({ type: 'upgrade' });
    return { ok: true };
  }

  public fireEmployee(empId: string): boolean {
    const emp = this.employees.find((e) => e.id === empId);
    if (!emp || emp.role === 'partner') return false;
    this.employees = this.employees.filter((e) => e.id !== empId);
    return true;
  }

  public getFormattedClock(): string {
    const progress = Math.min(1, this.shiftElapsedSec / this.shiftDurationSec);
    const totalMins = SHIFT_START_MINUTE + Math.floor(progress * (SHIFT_END_MINUTE - SHIFT_START_MINUTE));
    const h24 = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 > 12 ? h24 - 12 : h24;
    return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`;
  }

  public getStarRating(): number {
    return round2((this.reputation / 100) * 5);
  }

  /**
   * Main simulation tick called by Phaser update loop or unit tests.
   */
  public tick(rawDeltaSec: number): void {
    if (this.phase !== 'playing') return;
    const dt = Math.min(0.25, Math.max(0, rawDeltaSec)) * this.speedMultiplier;
    if (dt <= 0) return;

    this.shiftElapsedSec += dt;

    // 1. Spawn customers while shift open (stop new arrivals in final 10s)
    if (this.shiftElapsedSec < this.shiftDurationSec - 10) {
      this.nextCustomerTimerSec -= dt;
      if (this.nextCustomerTimerSec <= 0) {
        this.spawnCustomer();
        this.nextCustomerTimerSec = this.computeNextSpawnInterval();
      }
    }

    // 2. Update customers (movement + patience + eating)
    this.updateCustomers(dt);

    // 3. Update cooking stations
    this.updateCookingStation(this.grillSlots, dt);
    this.updateCookingStation(this.fryerSlots, dt);
    this.updateCookingStation(this.prepSlots, dt);
    this.updateCookingStation(this.drinkSlots, dt);

    // 4. Update active tickets patience & completion matching
    this.updateTickets(dt);

    // 5. Update autonomous employees
    this.updateEmployees(dt);

    // 6. Check End-of-Day transition
    const hasPendingCustomers = this.customers.some(
      (c) => c.state !== 'leaving_happy' && c.state !== 'leaving_angry'
    );
    if (this.shiftElapsedSec >= this.shiftDurationSec && (!hasPendingCustomers || this.shiftElapsedSec >= this.shiftDurationSec + 25)) {
      this.finishDay();
    }
  }

  private computeNextSpawnInterval(): number {
    const mktCfg = getEquipmentLevelConfig('marketing', this.equipmentLevels.marketing ?? 1);
    const trafficMult =
      (mktCfg.trafficMult ?? 1) *
      this.dayModifiers.trafficMult *
      (this.mode === 'lunch_rush' ? 1.45 : 1.0) *
      this.ownerOverrides.difficultyMultiplier;
    const base = Math.max(5.5, 13.5 - this.stage * 1.15);
    const jitter = 0.75 + Math.random() * 0.5;
    return Math.max(3.2, (base / trafficMult) * jitter);
  }

  public spawnCustomer(): CustomerEntity | null {
    const activeCount = this.customers.filter(
      (c) => c.state !== 'leaving_happy' && c.state !== 'leaving_angry'
    ).length;
    if (activeCount >= 14) return null;

    const orderable = this.getOrderableMenuItems();
    if (orderable.length === 0) {
      this.pushFeedback('Out of stock! Restock before next shift.', '#EF4444', STATION_COORDS.entrance.x, STATION_COORDS.entrance.y - 30, 'warn');
      return null;
    }

    const isRegular = Math.random() < 0.25;
    const regularProfile = isRegular
      ? NAMED_REGULARS[Math.floor(Math.random() * NAMED_REGULARS.length)]
      : null;

    const typeCfg = regularProfile
      ? CUSTOMER_TYPES.find((t) => t.id === regularProfile.typeId) ?? CUSTOMER_TYPES[0]
      : CUSTOMER_TYPES[Math.floor(Math.random() * CUSTOMER_TYPES.length)];

    const diningCfg = getEquipmentLevelConfig('dining', this.equipmentLevels.dining ?? 1);
    const patienceMult = (diningCfg.patienceBonus ?? 1) * this.dayModifiers.patienceMult;
    const patience = round2(typeCfg.patienceSec * patienceMult);
    const isTakeout = typeCfg.id === 'delivery' || Math.random() < 0.28;
    const shirtColor = typeCfg.shirtColors[Math.floor(Math.random() * typeCfg.shirtColors.length)];

    const queueIndex = this.customers.filter((c) => c.state === 'queue_order' || c.state === 'entering').length;
    const cust: CustomerEntity = {
      id: this.nextId('cust'),
      name: regularProfile ? regularProfile.name : `${typeCfg.label}`,
      typeId: typeCfg.id,
      typeLabel: typeCfg.label,
      isRegular,
      isTakeout,
      state: 'entering',
      tableId: null,
      ticketId: null,
      patienceMaxSec: patience,
      patienceLeftSec: patience,
      tipMult: typeCfg.tipMult,
      shirtColor,
      x: STATION_COORDS.entrance.x,
      y: STATION_COORDS.entrance.y + 45,
      targetX: STATION_COORDS.queueBase.x - Math.min(3, queueIndex) * 28,
      targetY: STATION_COORDS.queueBase.y + queueIndex * 34,
      eatTimerSec: 0,
      quip: regularProfile?.quip,
    };

    this.customers.push(cust);
    this.soundQueue.push({ type: 'customer_arrive' });
    return cust;
  }

  private updateCustomers(dt: number): void {
    const toRemove: string[] = [];

    for (const cust of this.customers) {
      // Smooth movement
      const dx = cust.targetX - cust.x;
      const dy = cust.targetY - cust.y;
      const dist = Math.hypot(dx, dy);
      const walkSpeed = 145;
      if (dist > 3) {
        const step = Math.min(dist, walkSpeed * dt);
        cust.x += (dx / dist) * step;
        cust.y += (dy / dist) * step;
      } else if (cust.state === 'entering') {
        cust.state = 'queue_order';
      } else if (cust.state === 'leaving_happy' || cust.state === 'leaving_angry') {
        toRemove.push(cust.id);
      }

      // Waiting patience
      if (
        cust.state === 'queue_order' ||
        cust.state === 'waiting_seat' ||
        cust.state === 'seated_waiting' ||
        cust.state === 'takeout_waiting'
      ) {
        cust.patienceLeftSec -= dt;
        if (cust.patienceLeftSec <= 0) {
          this.handleCustomerTimeout(cust);
        }
      } else if (cust.state === 'eating') {
        cust.eatTimerSec -= dt;
        if (cust.eatTimerSec <= 0) {
          this.finishCustomerEating(cust);
        }
      }
    }

    if (toRemove.length > 0) {
      this.customers = this.customers.filter((c) => !toRemove.includes(c.id));
    }
  }

  private handleCustomerTimeout(cust: CustomerEntity): void {
    if (cust.ticketId) {
      const t = this.tickets.find((tk) => tk.id === cust.ticketId);
      if (t && t.status !== 'served') {
        t.status = 'expired';
      }
    }
    if (cust.tableId !== null) {
      const tbl = this.tables.find((tb) => tb.id === cust.tableId);
      if (tbl) {
        tbl.occupiedByCustomerId = null;
        tbl.dirty = false;
      }
      cust.tableId = null;
    }
    cust.state = 'leaving_angry';
    cust.reactionEmoji = 'angry';
    cust.targetX = STATION_COORDS.entrance.x;
    cust.targetY = STATION_COORDS.entrance.y + 60;
    this.reputation = Math.max(0, round2(this.reputation - 3.5));
    this.currentLedger.ordersMissed += 1;
    this.stats.currentPerfectStreak = 0;
    this.soundQueue.push({ type: 'food_burn' });
    this.pushFeedback(`${cust.name} left! (-Rep)`, '#EF4444', cust.x, cust.y - 30, 'warn');
  }

  private finishCustomerEating(cust: CustomerEntity): void {
    if (cust.tableId !== null) {
      const tbl = this.tables.find((tb) => tb.id === cust.tableId);
      if (tbl) {
        tbl.occupiedByCustomerId = null;
        tbl.dirty = true;
      }
      cust.tableId = null;
    }
    cust.state = 'leaving_happy';
    cust.targetX = STATION_COORDS.entrance.x;
    cust.targetY = STATION_COORDS.entrance.y + 60;
  }

  /**
   * Player or Cashier takes the order of the first customer in queue (or a specific customerId).
   */
  public takeOrder(customerId?: string): OrderTicket | null {
    const cust = customerId
      ? this.customers.find(
          (c) => c.id === customerId && (c.state === 'queue_order' || c.state === 'entering')
        )
      : this.customers.find((c) => c.state === 'queue_order' || c.state === 'entering');

    if (!cust) return null;

    const orderable = this.getOrderableMenuItems();
    if (orderable.length === 0) {
      this.pushFeedback('No ingredients left!', '#EF4444', STATION_COORDS.register.x, STATION_COORDS.register.y - 30, 'warn');
      return null;
    }

    // Build order of 1-3 items based on customer type & stage
    const typeCfg = CUSTOMER_TYPES.find((t) => t.id === cust.typeId) ?? CUSTOMER_TYPES[0];
    const mains = orderable.filter((m) =>
      ['cheesesteak', 'cold', 'burger', 'specialty', 'basket'].includes(m.category)
    );
    const sides = orderable.filter((m) => m.category === 'side');
    const drinks = orderable.filter((m) => m.category === 'drink');

    const chosen: MenuItemConfig[] = [];
    if (mains.length > 0) {
      const preferred = mains.filter((m) => typeCfg.preferredCategories.includes(m.category));
      const pool = preferred.length > 0 ? preferred : mains;
      const regularFav = cust.isRegular
        ? NAMED_REGULARS.find((r) => r.name === cust.name)?.favItem
        : undefined;
      const favObj = regularFav ? mains.find((m) => m.id === regularFav) : undefined;
      chosen.push(favObj ?? pool[Math.floor(Math.random() * pool.length)]);
    } else {
      chosen.push(orderable[Math.floor(Math.random() * orderable.length)]);
    }

    if (sides.length > 0 && (this.stage >= 1 && Math.random() < (typeCfg.complexity >= 2 ? 0.65 : 0.38))) {
      chosen.push(sides[Math.floor(Math.random() * sides.length)]);
    }
    if (drinks.length > 0 && Math.random() < 0.45) {
      chosen.push(drinks[Math.floor(Math.random() * drinks.length)]);
    }

    // Assign table or takeout
    let assignedTable: TableState | undefined;
    if (!cust.isTakeout) {
      assignedTable = this.tables.find((t) => !t.occupiedByCustomerId && !t.dirty);
    }

    const totalPrice = round2(chosen.reduce((acc, item) => acc + item.price, 0));
    const ticket: OrderTicket = {
      id: this.nextId('tkt'),
      ticketNumber: this.nextTicketSeq++,
      customerId: cust.id,
      customerName: cust.name,
      isTakeout: !assignedTable,
      tableId: assignedTable ? assignedTable.id : null,
      items: chosen.map((m) => ({
        uid: this.nextId('oi'),
        menuItemId: m.id,
        name: m.shortName,
        station: m.station,
        fulfilled: false,
        accuracyScore: 1,
      })),
      totalPrice,
      createdAtSec: this.shiftElapsedSec,
      patienceMaxSec: cust.patienceMaxSec,
      patienceLeftSec: cust.patienceMaxSec,
      status: 'active',
      specialNote: cust.quip,
    };

    cust.ticketId = ticket.id;
    cust.patienceLeftSec = cust.patienceMaxSec;

    if (assignedTable) {
      assignedTable.occupiedByCustomerId = cust.id;
      cust.tableId = assignedTable.id;
      cust.isTakeout = false;
      cust.state = 'seated_waiting';
      cust.targetX = assignedTable.x;
      cust.targetY = assignedTable.y - 24;
    } else {
      cust.isTakeout = true;
      cust.state = 'takeout_waiting';
      const waitIdx = this.customers.filter((c) => c.state === 'takeout_waiting').length;
      cust.targetX = STATION_COORDS.takeout.x + (waitIdx % 3) * 38;
      cust.targetY = STATION_COORDS.takeout.y + Math.floor(waitIdx / 3) * 32;
    }

    this.tickets.push(ticket);
    this.requeueCustomers();
    this.soundQueue.push({ type: 'ticket_print' });
    this.pushFeedback(
      `Ticket #${ticket.ticketNumber} ($${totalPrice.toFixed(2)})`,
      '#F4A226',
      STATION_COORDS.register.x,
      STATION_COORDS.register.y - 36,
      'info'
    );
    return ticket;
  }

  private requeueCustomers(): void {
    const queued = this.customers.filter(
      (c) => c.state === 'queue_order' || c.state === 'entering'
    );
    queued.forEach((c, idx) => {
      c.targetX = STATION_COORDS.queueBase.x - Math.min(3, idx) * 28;
      c.targetY = STATION_COORDS.queueBase.y + idx * 34;
    });
  }

  /**
   * Starts cooking/prepping a menu item on its station.
   */
  public startCooking(
    menuItemId: string,
    slotIndex?: number,
    ticketId?: string
  ): { ok: boolean; reason?: string; slotId?: string } {
    const item = getMenuItemById(menuItemId);
    if (!item) return { ok: false, reason: 'Unknown menu item' };
    if (!this.hasIngredientsFor(menuItemId)) {
      this.soundQueue.push({ type: 'error' });
      this.pushFeedback(`Out of ingredients for ${item.shortName}!`, '#EF4444', STATION_COORDS.fridge.x, STATION_COORDS.fridge.y - 25, 'warn');
      return { ok: false, reason: 'Insufficient ingredients' };
    }

    const slots = this.getSlotsForStation(item.station);
    const slot =
      slotIndex !== undefined
        ? slots[slotIndex]
        : slots.find((s) => s.status === 'empty');

    if (!slot || slot.status !== 'empty') {
      return { ok: false, reason: `${item.station} is busy!` };
    }

    this.deductIngredientsFor(menuItemId);

    const eqCfg =
      item.station === 'grill'
        ? getEquipmentLevelConfig('grill', this.equipmentLevels.grill ?? 1)
        : item.station === 'fryer'
        ? getEquipmentLevelConfig('fryer', this.equipmentLevels.fryer ?? 1)
        : item.station === 'prep'
        ? getEquipmentLevelConfig('prep', this.equipmentLevels.prep ?? 1)
        : { speedMult: 1, prepSpeedMult: 1, burnGraceSec: 999 };

    const stationSpeed =
      (item.station === 'prep' ? eqCfg.prepSpeedMult : eqCfg.speedMult) ?? 1;
    const cookDuration = round2(
      item.cookTimeSec / (stationSpeed * this.dayModifiers.cookSpeedMult)
    );

    slot.status = 'cooking';
    slot.menuItemId = menuItemId;
    slot.ticketId = ticketId ?? null;
    slot.elapsedSec = 0;
    slot.cookDurationSec = Math.max(1.0, cookDuration);
    slot.burnGraceSec = eqCfg.burnGraceSec ?? 6;
    slot.cheeseApplied = 'none';
    slot.seasoned = false;

    if (item.station === 'grill') {
      this.soundQueue.push({ type: 'grill_drop' });
    } else if (item.station === 'fryer') {
      this.soundQueue.push({ type: 'fryer_drop' });
    }
    return { ok: true, slotId: slot.id };
  }

  public getSlotsForStation(station: CookingSlot['station']): CookingSlot[] {
    switch (station) {
      case 'grill':
        return this.grillSlots;
      case 'fryer':
        return this.fryerSlots;
      case 'prep':
        return this.prepSlots;
      case 'drink':
        return this.drinkSlots;
    }
  }

  private updateCookingStation(slots: CookingSlot[], dt: number): void {
    for (const slot of slots) {
      if (slot.status === 'cooking') {
        slot.elapsedSec += dt;
        if (slot.elapsedSec >= slot.cookDurationSec) {
          if (slot.station === 'drink') {
            // Fountain drinks auto-finish cleanly to the Ready Tray
            this.finishSlotToTray(slot);
          } else if (slot.station === 'grill') {
            const item = slot.menuItemId ? getMenuItemById(slot.menuItemId) : undefined;
            const needsCheeseStep =
              item && (item.category === 'cheesesteak' || item.category === 'burger' || item.category === 'specialty');
            slot.status = needsCheeseStep ? 'needs_finish' : 'ready';
            this.soundQueue.push({ type: 'food_ready' });
          } else {
            slot.status = 'ready';
            this.soundQueue.push({ type: 'food_ready' });
          }
        }
      } else if (slot.status === 'ready' || slot.status === 'needs_finish') {
        // Burn timer only applies to hot grill/fryer
        if (slot.station === 'grill' || slot.station === 'fryer') {
          slot.elapsedSec += dt;
          const totalLimit = slot.cookDurationSec + slot.burnGraceSec;
          if (slot.elapsedSec >= totalLimit) {
            slot.status = 'burned';
            this.soundQueue.push({ type: 'food_burn' });
            const coord = slot.station === 'grill' ? STATION_COORDS.grill : STATION_COORDS.fryer;
            this.pushFeedback('BURNED!', '#EF4444', coord.x, coord.y - 35, 'warn');
          }
        }
      }
    }
  }

  /**
   * Season/flip on the grill while cooking for a +10% quality tip boost!
   */
  public seasonGrillSlot(slotId: string): boolean {
    const slot = this.grillSlots.find((s) => s.id === slotId);
    if (!slot || (slot.status !== 'cooking' && slot.status !== 'needs_finish')) return false;
    if (slot.seasoned) return false;
    slot.seasoned = true;
    this.pushFeedback(
      'Sizzlin’ Flip! +Quality',
      '#F4A226',
      STATION_COORDS.grill.x + (slot.index - 1) * 42,
      STATION_COORDS.grill.y - 44 - slot.index * 16,
      'info'
    );
    return true;
  }

  /**
   * Complete a grill/fryer/prep slot into the Ready Tray.
   * For cheesesteaks on the grill, applying White American vs Cheez Whiz determines the final sandwich!
   */
  public finishSlotToTray(
    slot: CookingSlot,
    chosenCheese?: 'white_american' | 'cheez_whiz'
  ): { ok: boolean; producedItemId?: string } {
    if (slot.status !== 'ready' && slot.status !== 'needs_finish' && slot.status !== 'cooking') {
      return { ok: false };
    }
    // Can only auto-pull cooking if drink
    if (slot.status === 'cooking' && slot.station !== 'drink') {
      return { ok: false };
    }
    if (!slot.menuItemId) return { ok: false };

    let producedId = slot.menuItemId;

    // Cheese choice on classic Philly vs Whiz checks real recipe accuracy!
    if (chosenCheese && (producedId === 'philly_cheesesteak' || producedId === 'cheesesteak_whiz')) {
      producedId = chosenCheese === 'cheez_whiz' ? 'cheesesteak_whiz' : 'philly_cheesesteak';
    }

    const item = getMenuItemById(producedId);
    if (!item) return { ok: false };

    const quality = slot.seasoned ? 1.15 : 1.0;
    this.readyTray.push({
      id: this.nextId('tray'),
      menuItemId: item.id,
      name: item.shortName,
      station: item.station,
      quality,
      createdAtSec: this.shiftElapsedSec,
    });

    this.clearSlot(slot);
    this.refreshTicketMatches();
    return { ok: true, producedItemId: item.id };
  }

  public discardBurnedOrSlot(slotId: string): boolean {
    const allSlots = [
      ...this.grillSlots,
      ...this.fryerSlots,
      ...this.prepSlots,
      ...this.drinkSlots,
    ];
    const slot = allSlots.find((s) => s.id === slotId);
    if (!slot || slot.status === 'empty') return false;

    if (slot.menuItemId) {
      const item = getMenuItemById(slot.menuItemId);
      if (item) {
        const storageCfg = getEquipmentLevelConfig('storage', this.equipmentLevels.storage ?? 1);
        const wasteFactor = 1 - (storageCfg.wasteReduction ?? 0);
        let cost = 0;
        for (const [ingId, qty] of Object.entries(item.ingredients)) {
          cost += this.getIngredientUnitCost(ingId) * qty;
        }
        this.currentLedger.wasteCost = round2(this.currentLedger.wasteCost + cost * wasteFactor);
      }
    }
    this.clearSlot(slot);
    this.soundQueue.push({ type: 'table_clean' });
    return true;
  }

  private clearSlot(slot: CookingSlot): void {
    slot.status = 'empty';
    slot.menuItemId = null;
    slot.ticketId = null;
    slot.elapsedSec = 0;
    slot.cheeseApplied = 'none';
    slot.seasoned = false;
  }

  private updateTickets(dt: number): void {
    for (const t of this.tickets) {
      if (t.status === 'active' || t.status === 'ready') {
        t.patienceLeftSec = Math.max(0, t.patienceLeftSec - dt);
      }
    }
    this.refreshTicketMatches();
  }

  public refreshTicketMatches(): void {
    // Non-destructively mark tickets whose items exist in readyTray
    const tempCounts: Record<string, number> = {};
    for (const r of this.readyTray) {
      tempCounts[r.menuItemId] = (tempCounts[r.menuItemId] ?? 0) + 1;
    }

    for (const t of this.tickets) {
      if (t.status === 'served' || t.status === 'expired') continue;
      const localCounts = { ...tempCounts };
      let allMatched = true;
      for (const entry of t.items) {
        if ((localCounts[entry.menuItemId] ?? 0) > 0) {
          localCounts[entry.menuItemId] -= 1;
          entry.fulfilled = true;
        } else {
          entry.fulfilled = false;
          allMatched = false;
        }
      }
      t.status = allMatched ? 'ready' : 'active';
      // Reserve matched items for earlier tickets so UI is accurate
      if (allMatched) {
        for (const entry of t.items) {
          tempCounts[entry.menuItemId] = Math.max(0, (tempCounts[entry.menuItemId] ?? 0) - 1);
        }
      }
    }
  }

  /**
   * Deliver a completed (or substituted) order ticket to the customer!
   */
  public serveOrder(
    ticketId: string,
    allowSubstitute = false
  ): { ok: boolean; reason?: string; earned?: number; tip?: number } {
    const ticket = this.tickets.find(
      (t) => t.id === ticketId && (t.status === 'active' || t.status === 'ready')
    );
    if (!ticket) return { ok: false, reason: 'Ticket not active' };

    // Check tray items
    const consumedIds: string[] = [];
    let accuracySum = 0;
    let qualitySum = 0;

    for (const entry of ticket.items) {
      const exactIdx = this.readyTray.findIndex(
        (r) => r.menuItemId === entry.menuItemId && !consumedIds.includes(r.id)
      );
      if (exactIdx !== -1) {
        const picked = this.readyTray[exactIdx];
        consumedIds.push(picked.id);
        accuracySum += 1.0;
        qualitySum += picked.quality;
      } else if (allowSubstitute) {
        // Look for same-category substitute (e.g. Philly Classic instead of Whiz)
        const targetCfg = getMenuItemById(entry.menuItemId);
        const subIdx = this.readyTray.findIndex((r) => {
          if (consumedIds.includes(r.id)) return false;
          const rCfg = getMenuItemById(r.menuItemId);
          return rCfg && targetCfg && rCfg.category === targetCfg.category;
        });
        if (subIdx !== -1) {
          const picked = this.readyTray[subIdx];
          consumedIds.push(picked.id);
          accuracySum += 0.55;
          qualitySum += picked.quality * 0.75;
        } else {
          return { ok: false, reason: `Missing ${entry.name} on Expo counter` };
        }
      } else {
        return { ok: false, reason: `Waiting on ${entry.name}` };
      }
    }

    // Consume items from readyTray
    this.readyTray = this.readyTray.filter((r) => !consumedIds.includes(r.id));
    ticket.status = 'served';

    const avgAccuracy = accuracySum / ticket.items.length;
    const avgQuality = qualitySum / ticket.items.length;
    const cust = this.customers.find((c) => c.id === ticket.customerId);

    const patienceRatio = Math.max(0, Math.min(1, ticket.patienceLeftSec / ticket.patienceMaxSec));
    const regCfg = getEquipmentLevelConfig('register', this.equipmentLevels.register ?? 1);
    const prepCfg = getEquipmentLevelConfig('prep', this.equipmentLevels.prep ?? 1);
    const supplier = getSupplierById(this.selectedSupplierId);

    const tipRate =
      (0.1 +
        patienceRatio * 0.12 +
        (regCfg.tipBonus ?? 0) +
        (prepCfg.accuracyTipBonus ?? 0) +
        supplier.qualityBonus +
        this.dayModifiers.tipBonus) *
      (cust?.tipMult ?? 1) *
      avgQuality *
      (avgAccuracy < 0.9 ? 0.25 : 1);

    const revenue = round2(ticket.totalPrice * (avgAccuracy < 0.9 ? 0.85 : 1));
    const tip = round2(Math.max(0, revenue * tipRate));
    const totalEarned = round2(revenue + tip);

    this.cash = round2(this.cash + totalEarned);
    this.currentLedger.grossRevenue = round2(this.currentLedger.grossRevenue + revenue);
    this.currentLedger.tipsEarned = round2(this.currentLedger.tipsEarned + tip);
    this.currentLedger.ordersCompleted += 1;

    this.stats.totalOrdersServed += 1;
    this.stats.totalRevenue = round2(this.stats.totalRevenue + totalEarned);
    this.stats.totalTips = round2(this.stats.totalTips + tip);

    const orderDuration = round2(this.shiftElapsedSec - ticket.createdAtSec);
    if (this.stats.fastestOrderSec === null || orderDuration < this.stats.fastestOrderSec) {
      this.stats.fastestOrderSec = orderDuration;
    }

    const isPerfect = avgAccuracy >= 0.99 && patienceRatio > 0.35;
    if (isPerfect) {
      this.currentLedger.perfectOrders += 1;
      this.stats.currentPerfectStreak += 1;
      if (this.stats.currentPerfectStreak > this.stats.bestPerfectStreak) {
        this.stats.bestPerfectStreak = this.stats.currentPerfectStreak;
      }
      const mktCfg = getEquipmentLevelConfig('marketing', this.equipmentLevels.marketing ?? 1);
      this.reputation = Math.min(
        100,
        round2(this.reputation + 1.8 * (mktCfg.reputationGainMult ?? 1))
      );
    } else {
      this.stats.currentPerfectStreak = 0;
      if (avgAccuracy < 0.9) {
        this.reputation = Math.max(0, round2(this.reputation - 1.5));
      } else {
        this.reputation = Math.min(100, round2(this.reputation + 0.7));
      }
    }

    if (cust) {
      cust.reactionEmoji = isPerfect ? 'star' : avgAccuracy < 0.9 ? 'confused' : 'happy';
      if (cust.isTakeout || cust.tableId === null) {
        cust.state = 'leaving_happy';
        cust.targetX = STATION_COORDS.entrance.x;
        cust.targetY = STATION_COORDS.entrance.y + 60;
      } else {
        cust.state = 'eating';
        cust.eatTimerSec = 5.5;
      }
      this.pushFeedback(
        isPerfect
          ? `+$${totalEarned.toFixed(2)} (PERFECT! +$${tip.toFixed(2)} tip)`
          : avgAccuracy < 0.9
          ? `+$${totalEarned.toFixed(2)} (Wrong item!)`
          : `+$${totalEarned.toFixed(2)}`,
        isPerfect ? '#2D936C' : avgAccuracy < 0.9 ? '#F59E0B' : '#10B981',
        cust.x,
        cust.y - 34,
        isPerfect ? 'tip' : 'money'
      );
    }

    this.soundQueue.push({ type: 'serve_success' });
    this.soundQueue.push({ type: 'cash_register' });
    this.checkStageProgression();
    this.checkAchievements();
    this.refreshTicketMatches();

    return { ok: true, earned: revenue, tip };
  }

  public cleanTable(tableId: number): boolean {
    const tbl = this.tables.find((t) => t.id === tableId);
    if (!tbl || !tbl.dirty) return false;
    tbl.dirty = false;
    this.soundQueue.push({ type: 'table_clean' });
    this.pushFeedback('Table Clean!', '#38BDF8', tbl.x, tbl.y - 25, 'info');
    return true;
  }

  /**
   * Autonomous Employee AI: scans bottlenecks and helps out in real time!
   */
  private updateEmployees(dt: number): void {
    for (const emp of this.employees) {
      // Move toward target
      const dx = emp.targetX - emp.x;
      const dy = emp.targetY - emp.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const move = Math.min(dist, 165 * emp.speed * dt);
        emp.x += (dx / dist) * move;
        emp.y += (dy / dist) * move;
        continue;
      }

      if (emp.taskTimer > 0) {
        emp.taskTimer -= dt * emp.speed;
        if (emp.taskTimer <= 0) {
          this.completeEmployeeTask(emp);
        }
        continue;
      }

      // Assign next task based on role
      this.assignEmployeeTask(emp);
    }
  }

  private assignEmployeeTask(emp: HiredEmployee): void {
    const canCashier = emp.role === 'cashier' || emp.role === 'partner' || emp.role === 'manager';
    const canClean = emp.role === 'cleaner' || emp.role === 'partner' || emp.role === 'manager';
    const canGrill = emp.role === 'grill_cook' || emp.role === 'manager';
    const canFryer = emp.role === 'fryer_op' || emp.role === 'manager';
    const canPrepServe =
      emp.role === 'prep_cook' || emp.role === 'cleaner' || emp.role === 'partner' || emp.role === 'manager';

    // 1. Clean dirty tables
    if (canClean) {
      const dirty = this.tables.find((t) => t.dirty);
      if (dirty) {
        emp.currentTask = `clean:${dirty.id}`;
        emp.targetX = dirty.x;
        emp.targetY = dirty.y + 22;
        emp.taskTimer = 1.2;
        return;
      }
    }

    // 2. Take order at register
    if (canCashier) {
      const waiting = this.customers.find((c) => c.state === 'queue_order');
      if (waiting) {
        emp.currentTask = `order:${waiting.id}`;
        emp.targetX = STATION_COORDS.register.x;
        emp.targetY = STATION_COORDS.register.y + 32;
        emp.taskTimer = 1.3;
        return;
      }
    }

    // 3. Finish ready grill/fryer slots or pull needs_finish
    if (canGrill) {
      const finishGrill = this.grillSlots.find(
        (s) => s.status === 'needs_finish' || s.status === 'ready'
      );
      if (finishGrill) {
        emp.currentTask = `finish_slot:${finishGrill.id}`;
        emp.targetX = STATION_COORDS.grill.x;
        emp.targetY = STATION_COORDS.grill.y + 32;
        emp.taskTimer = 0.9;
        return;
      }
      // Or start needed grill item from active ticket
      const emptyGrill = this.grillSlots.find((s) => s.status === 'empty');
      if (emptyGrill) {
        const needed = this.findUnstartedItemForStation('grill');
        if (needed) {
          emp.currentTask = `start_cook:${needed.menuItemId}:${needed.ticketId}`;
          emp.targetX = STATION_COORDS.grill.x;
          emp.targetY = STATION_COORDS.grill.y + 32;
          emp.taskTimer = 1.1;
          return;
        }
      }
    }

    if (canFryer) {
      const readyFry = this.fryerSlots.find((s) => s.status === 'ready');
      if (readyFry) {
        emp.currentTask = `finish_slot:${readyFry.id}`;
        emp.targetX = STATION_COORDS.fryer.x;
        emp.targetY = STATION_COORDS.fryer.y + 32;
        emp.taskTimer = 0.8;
        return;
      }
      const emptyFry = this.fryerSlots.find((s) => s.status === 'empty');
      if (emptyFry) {
        const needed = this.findUnstartedItemForStation('fryer');
        if (needed) {
          emp.currentTask = `start_cook:${needed.menuItemId}:${needed.ticketId}`;
          emp.targetX = STATION_COORDS.fryer.x;
          emp.targetY = STATION_COORDS.fryer.y + 32;
          emp.taskTimer = 1.0;
          return;
        }
      }
    }

    // 4. Prep/Drinks + Serve ready tickets
    if (canPrepServe) {
      const readyTicket = this.tickets.find((t) => t.status === 'ready');
      if (readyTicket) {
        emp.currentTask = `serve:${readyTicket.id}`;
        emp.targetX = STATION_COORDS.expo.x;
        emp.targetY = STATION_COORDS.expo.y + 28;
        emp.taskTimer = 1.1;
        return;
      }
      if (emp.role === 'prep_cook' || emp.role === 'partner' || emp.role === 'manager') {
        const readyPrep = this.prepSlots.find((s) => s.status === 'ready');
        if (readyPrep) {
          emp.currentTask = `finish_slot:${readyPrep.id}`;
          emp.targetX = STATION_COORDS.prep.x;
          emp.targetY = STATION_COORDS.prep.y + 30;
          emp.taskTimer = 0.8;
          return;
        }
        const emptyDrink = this.drinkSlots.find((s) => s.status === 'empty');
        if (emptyDrink) {
          const neededDrink = this.findUnstartedItemForStation('drink');
          if (neededDrink) {
            emp.currentTask = `start_cook:${neededDrink.menuItemId}:${neededDrink.ticketId}`;
            emp.targetX = STATION_COORDS.drinks.x;
            emp.targetY = STATION_COORDS.drinks.y + 30;
            emp.taskTimer = 0.7;
            return;
          }
        }
      }
    }
  }

  private findUnstartedItemForStation(
    station: CookingSlot['station']
  ): { menuItemId: string; ticketId: string } | null {
    // Count already cooking or ready
    const supplyCounts: Record<string, number> = {};
    for (const r of this.readyTray) {
      supplyCounts[r.menuItemId] = (supplyCounts[r.menuItemId] ?? 0) + 1;
    }
    for (const s of this.getSlotsForStation(station)) {
      if (s.status !== 'empty' && s.status !== 'burned' && s.menuItemId) {
        supplyCounts[s.menuItemId] = (supplyCounts[s.menuItemId] ?? 0) + 1;
      }
    }

    for (const t of this.tickets) {
      if (t.status !== 'active') continue;
      for (const item of t.items) {
        if (item.station !== station) continue;
        if ((supplyCounts[item.menuItemId] ?? 0) > 0) {
          supplyCounts[item.menuItemId] -= 1;
        } else if (this.hasIngredientsFor(item.menuItemId)) {
          return { menuItemId: item.menuItemId, ticketId: t.id };
        }
      }
    }
    return null;
  }

  private completeEmployeeTask(emp: HiredEmployee): void {
    const task = emp.currentTask;
    emp.currentTask = null;
    if (!task) return;
    const [action, arg1, arg2] = task.split(':');

    if (action === 'clean') {
      this.cleanTable(Number(arg1));
    } else if (action === 'order') {
      this.takeOrder(arg1);
    } else if (action === 'serve') {
      this.serveOrder(arg1, false);
    } else if (action === 'start_cook') {
      this.startCooking(arg1, undefined, arg2);
    } else if (action === 'finish_slot') {
      const allSlots = [...this.grillSlots, ...this.fryerSlots, ...this.prepSlots];
      const slot = allSlots.find((s) => s.id === arg1);
      if (slot && (slot.status === 'ready' || slot.status === 'needs_finish')) {
        const cheese =
          slot.menuItemId === 'cheesesteak_whiz' || slot.menuItemId === 'chop_cheese_whiz'
            ? 'cheez_whiz'
            : 'white_american';
        this.finishSlotToTray(slot, cheese);
      }
    }
  }

  /**
   * Concludes the business day, reconciles P&L (`Net Profit = Revenue - Operating Expenses`),
   * checks achievements, and switches to EOD screen.
   */
  public finishDay(): DailyLedger {
    const wagesCost = round2(this.employees.reduce((sum, e) => sum + e.dailyWage, 0));
    const rentAndUtilities = this.mode === 'sandbox' ? 0 : round2(36 + this.stage * 10);
    const maintenanceCost = this.mode === 'sandbox' ? 0 : round2(8 + this.stats.upgradesPurchased * 2.5);

    if (this.mode !== 'sandbox') {
      this.cash = round2(this.cash - wagesCost - rentAndUtilities - maintenanceCost);
    }

    // Prevent soft-lock in Career/100 Challenge if broke & empty
    if (this.mode !== 'sandbox' && this.cash < 20) {
      const hasSteak = (this.inventory.steak ?? 0) >= 2 && (this.inventory.hoagie_roll ?? 0) >= 2;
      if (!hasSteak) {
        this.cash = round2(this.cash + 65);
        this.pushFeedback("19th St Community Micro-Grant +$65!", '#F4A226', 600, 300, 'info');
      }
    }

    const totalRevenue = round2(
      this.currentLedger.grossRevenue +
        this.currentLedger.tipsEarned +
        Math.max(0, this.currentLedger.eventDeltaCash)
    );
    const totalExpenses = round2(
      this.currentLedger.foodCost +
        wagesCost +
        rentAndUtilities +
        maintenanceCost +
        this.currentLedger.wasteCost +
        Math.max(0, -this.currentLedger.eventDeltaCash)
    );
    const netProfit = round2(totalRevenue - totalExpenses);

    this.currentLedger.wagesCost = wagesCost;
    this.currentLedger.rentAndUtilities = rentAndUtilities;
    this.currentLedger.maintenanceCost = maintenanceCost;
    this.currentLedger.netProfit = netProfit;

    if (totalRevenue > this.stats.highestDailyRevenue) {
      this.stats.highestDailyRevenue = totalRevenue;
    }
    if (netProfit > this.stats.highestDailyProfit) {
      this.stats.highestDailyProfit = netProfit;
    }

    this.ledgerHistory.push({ ...this.currentLedger });
    this.checkAchievements(true);
    this.phase = 'eod';
    return this.currentLedger;
  }

  public advanceToNextDay(): { triggeredEvent: GameEventConfig | null } {
    this.day += 1;
    this.setupDayState();

    // Trigger "A Day in Phil's Shoes" or business challenge every 1-2 days
    const eligible = GAME_EVENTS.filter((e) => this.day >= e.minDay);
    if (eligible.length > 0 && (this.day === 2 || this.day % 2 === 1 || Math.random() < 0.6)) {
      const picked = eligible[Math.floor(Math.random() * eligible.length)];
      this.activeEvent = picked;
      this.phase = 'event';
      return { triggeredEvent: picked };
    }

    this.phase = 'playing';
    return { triggeredEvent: null };
  }

  public resolveEventChoice(choiceIndex: number): void {
    if (!this.activeEvent) return;
    const choice: GameEventChoice | undefined = this.activeEvent.choices[choiceIndex];
    if (!choice) return;

    const fx = choice.effects;
    if (typeof fx.cash === 'number' && fx.cash !== 0) {
      this.cash = round2(this.cash + fx.cash);
      this.currentLedger.eventDeltaCash = round2(this.currentLedger.eventDeltaCash + fx.cash);
    }
    if (typeof fx.reputation === 'number') {
      this.reputation = Math.max(0, Math.min(100, round2(this.reputation + fx.reputation)));
    }
    if (typeof fx.trafficMult === 'number') {
      this.dayModifiers.trafficMult = round2(this.dayModifiers.trafficMult * fx.trafficMult);
    }
    if (typeof fx.patienceMult === 'number') {
      this.dayModifiers.patienceMult = round2(this.dayModifiers.patienceMult * fx.patienceMult);
    }
    if (typeof fx.cookSpeedMult === 'number') {
      this.dayModifiers.cookSpeedMult = round2(this.dayModifiers.cookSpeedMult * fx.cookSpeedMult);
    }
    if (typeof fx.tipBonus === 'number') {
      this.dayModifiers.tipBonus = round2(this.dayModifiers.tipBonus + fx.tipBonus);
    }
    if (fx.addInventory) {
      const cap = this.getStorageCapacity();
      for (const [ingId, qty] of Object.entries(fx.addInventory)) {
        this.inventory[ingId] = Math.min(cap, (this.inventory[ingId] ?? 0) + qty);
      }
    }

    this.activeEvent = null;
    this.phase = 'playing';
    this.checkStageProgression();
  }

  private checkStageProgression(): void {
    for (const st of STAGES) {
      if (
        st.stage > this.stage &&
        this.stats.totalOrdersServed >= st.minOrders &&
        this.reputation >= st.minRep
      ) {
        this.stage = st.stage;
        this.soundQueue.push({ type: 'upgrade' });
        this.pushFeedback(
          `STAGE ${st.stage}: ${st.name.toUpperCase()}!`,
          '#F4A226',
          600,
          260,
          'achievement'
        );
      }
    }
  }

  private checkAchievements(isEod = false): void {
    const unlock = (id: string) => {
      if (!this.unlockedAchievements.includes(id)) {
        this.unlockedAchievements.push(id);
        const cfg = ACHIEVEMENTS.find((a) => a.id === id);
        if (cfg) {
          this.soundQueue.push({ type: 'achievement' });
          this.pushFeedback(`Achievement: ${cfg.name}`, '#FBBF24', 600, 285, 'achievement');
        }
      }
    };

    if (this.stats.totalOrdersServed >= 1) unlock('first_cheesesteak');
    if (this.currentLedger.perfectOrders >= 1) unlock('perfect_order');
    if (this.stats.bestPerfectStreak >= 5) unlock('streak_5');
    if (this.stats.totalOrdersServed >= 25) unlock('orders_25');
    if (this.stats.totalOrdersServed >= 100) unlock('orders_100');
    if (this.stats.upgradesPurchased >= 3) unlock('upgrade_3');
    if (this.employees.length >= 3) unlock('full_crew');

    if (isEod) {
      if (this.currentLedger.ordersCompleted >= 3 && this.currentLedger.wasteCost === 0) {
        unlock('no_waste_day');
      }
      if (this.currentLedger.netProfit > 0) unlock('profitable_day');
      if (this.currentLedger.netProfit > BRANDING.realPhilBenchmark.bestDayProfit) {
        unlock('beat_phil');
      }
    }
  }

  private pushFeedback(
    text: string,
    color: string,
    x: number,
    y: number,
    kind: WorldFeedbackEvent['kind']
  ): void {
    this.feedbackQueue.push({
      id: this.nextId('fb'),
      text,
      color,
      x,
      y,
      kind,
    });
  }
}
