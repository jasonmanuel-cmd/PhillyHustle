export type GameMode =
  | 'career'
  | 'lunch_rush'
  | 'phil_mode'
  | 'hundred_challenge'
  | 'endless'
  | 'sandbox';

export type GamePhase = 'title' | 'playing' | 'paused' | 'event' | 'eod';

export type StationId =
  | 'entrance'
  | 'register'
  | 'fridge'
  | 'prep'
  | 'grill'
  | 'fryer'
  | 'drinks'
  | 'expo'
  | 'dining';

export type CookingStationKind = 'grill' | 'fryer' | 'prep' | 'drink';

export interface MenuItemConfig {
  id: string;
  name: string;
  shortName: string;
  category: string;
  price: number;
  isAuthenticPrice: boolean;
  unlockStage: number;
  station: CookingStationKind;
  cookTimeSec: number;
  description: string;
  recipe: Record<string, unknown>;
  ingredients: Record<string, number>;
}

export interface IngredientConfig {
  id: string;
  name: string;
  unit: string;
  packSize: number;
  baseCost: number;
  category: string;
  storage: string;
}

export interface SupplierConfig {
  id: string;
  name: string;
  tagline: string;
  costMultiplier: number;
  qualityBonus: number;
  deliveryDelayRisk: number;
}

export interface EquipmentLevelConfig {
  level: number;
  name: string;
  cost: number;
  unlockStage: number;
  visualTier: number;
  slots?: number;
  speedMult?: number;
  burnGraceSec?: number;
  orderTimeMult?: number;
  tipBonus?: number;
  tables?: number;
  patienceBonus?: number;
  capacityPerIngredient?: number;
  wasteReduction?: number;
  prepSpeedMult?: number;
  accuracyTipBonus?: number;
  trafficMult?: number;
  reputationGainMult?: number;
}

export interface EquipmentCategoryConfig {
  id: string;
  name: string;
  description: string;
  levels: EquipmentLevelConfig[];
}

export interface EmployeeRoleConfig {
  id: string;
  name: string;
  role: 'partner' | 'cashier' | 'grill_cook' | 'fryer_op' | 'prep_cook' | 'cleaner' | 'manager';
  hireCost: number;
  dailyWage: number;
  speed: number;
  accuracy: number;
  reliability: number;
  color: string;
  unlockStage: number;
  philModeOnly?: boolean;
  description: string;
}

export interface HiredEmployee {
  id: string;
  roleId: string;
  name: string;
  role: EmployeeRoleConfig['role'];
  trainingLevel: number;
  speed: number;
  accuracy: number;
  dailyWage: number;
  color: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  currentTask: string | null;
  taskTimer: number;
}

export interface CustomerTypeConfig {
  id: string;
  label: string;
  patienceSec: number;
  tipMult: number;
  complexity: number;
  preferredCategories: string[];
  shirtColors: string[];
}

export interface OrderItemEntry {
  uid: string;
  menuItemId: string;
  name: string;
  station: CookingStationKind;
  fulfilled: boolean;
  accuracyScore: number; // 1 = exact match, 0.5 = substitute
}

export interface OrderTicket {
  id: string;
  ticketNumber: number;
  customerId: string;
  customerName: string;
  isTakeout: boolean;
  tableId: number | null;
  items: OrderItemEntry[];
  totalPrice: number;
  createdAtSec: number;
  patienceMaxSec: number;
  patienceLeftSec: number;
  status: 'active' | 'ready' | 'served' | 'expired';
  specialNote?: string;
}

export type SlotStatus = 'empty' | 'cooking' | 'needs_finish' | 'ready' | 'burned';

export interface CookingSlot {
  id: string;
  station: CookingStationKind;
  index: number;
  status: SlotStatus;
  menuItemId: string | null;
  ticketId: string | null;
  elapsedSec: number;
  cookDurationSec: number;
  burnGraceSec: number;
  cheeseApplied: 'none' | 'white_american' | 'cheez_whiz';
  seasoned: boolean;
}

export interface ReadyTrayItem {
  id: string;
  menuItemId: string;
  name: string;
  station: CookingStationKind;
  quality: number; // 0.6 to 1.15
  createdAtSec: number;
}

export type CustomerState =
  | 'entering'
  | 'queue_order'
  | 'waiting_seat'
  | 'seated_waiting'
  | 'takeout_waiting'
  | 'eating'
  | 'leaving_happy'
  | 'leaving_angry';

export interface CustomerEntity {
  id: string;
  name: string;
  typeId: string;
  typeLabel: string;
  isRegular: boolean;
  isTakeout: boolean;
  state: CustomerState;
  tableId: number | null;
  ticketId: string | null;
  patienceMaxSec: number;
  patienceLeftSec: number;
  tipMult: number;
  shirtColor: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  eatTimerSec: number;
  quip?: string;
  reactionEmoji?: string;
}

export interface TableState {
  id: number;
  occupiedByCustomerId: string | null;
  dirty: boolean;
  x: number;
  y: number;
}

export interface DailyLedger {
  day: number;
  ordersCompleted: number;
  ordersMissed: number;
  perfectOrders: number;
  grossRevenue: number;
  tipsEarned: number;
  foodCost: number;
  wagesCost: number;
  rentAndUtilities: number;
  maintenanceCost: number;
  wasteCost: number;
  eventDeltaCash: number;
  netProfit: number;
}

export interface GameEventChoice {
  label: string;
  effects: {
    cash?: number;
    reputation?: number;
    tipBonus?: number;
    trafficMult?: number;
    patienceMult?: number;
    cookSpeedMult?: number;
    addInventory?: Record<string, number>;
  };
}

export interface GameEventConfig {
  id: string;
  title: string;
  category: string;
  minDay: number;
  description: string;
  choices: GameEventChoice[];
}

export interface ProgressionStage {
  stage: number;
  name: string;
  minOrders: number;
  minRep: number;
  description: string;
}

export interface AchievementConfig {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export interface OwnerOverrides {
  promoMessage: string;
  difficultyMultiplier: number;
  disabledMenuIds: string[];
  realRewardsEnabled: boolean;
}

export interface SimulationStats {
  totalOrdersServed: number;
  totalRevenue: number;
  highestDailyRevenue: number;
  highestDailyProfit: number;
  bestPerfectStreak: number;
  currentPerfectStreak: number;
  fastestOrderSec: number | null;
  upgradesPurchased: number;
  totalTips: number;
}

export interface SaveStateV1 {
  version: number;
  mode: GameMode;
  day: number;
  cash: number;
  reputation: number; // 0 to 100 (maps to 0.0 - 5.0 stars)
  stage: number;
  selectedSupplierId: string;
  inventory: Record<string, number>;
  equipmentLevels: Record<string, number>;
  employees: HiredEmployee[];
  unlockedAchievements: string[];
  stats: SimulationStats;
  ledgerHistory: DailyLedger[];
  ownerOverrides: OwnerOverrides;
  savedAtIso: string;
}

export interface ActiveDayModifiers {
  trafficMult: number;
  patienceMult: number;
  cookSpeedMult: number;
  tipBonus: number;
}

export interface WorldFeedbackEvent {
  id: string;
  text: string;
  color: string;
  x: number;
  y: number;
  kind: 'money' | 'tip' | 'warn' | 'info' | 'achievement';
}

export interface SoundTriggerEvent {
  type:
    | 'customer_arrive'
    | 'ticket_print'
    | 'grill_drop'
    | 'fryer_drop'
    | 'food_ready'
    | 'food_burn'
    | 'serve_success'
    | 'cash_register'
    | 'table_clean'
    | 'upgrade'
    | 'achievement'
    | 'error';
}
