import { describe, expect, it } from 'vitest';
import { SimulationEngine, round2 } from '../src/engine/SimulationEngine';
import {
  StorageLike,
  loadGameState,
  saveGameState,
  isValidSaveState,
} from '../src/engine/SaveManager';
import { getMenuItemById } from '../src/engine/configLoader';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('The Philly Hustle SimulationEngine', () => {
  it('spawns customers, takes orders, and creates valid tickets', () => {
    const engine = new SimulationEngine('career');
    engine.startNewGame('career', true);

    const cust = engine.spawnCustomer();
    expect(cust).not.toBeNull();
    expect(engine.customers.length).toBe(1);

    // Advance slightly so customer enters queue_order
    engine.tick(0.2);
    const ticket = engine.takeOrder();
    expect(ticket).not.toBeNull();
    expect(ticket!.items.length).toBeGreaterThanOrEqual(1);
    for (const entry of ticket!.items) {
      expect(getMenuItemById(entry.menuItemId)).toBeDefined();
    }
  });

  it('deducts inventory cleanly and never creates negative inventory', () => {
    const engine = new SimulationEngine('career');
    engine.startNewGame('career', true);

    engine.inventory.steak = 1;
    engine.inventory.hoagie_roll = 1;
    engine.inventory.white_american = 1;
    engine.inventory.peppers_onions = 1;
    engine.inventory.sauces = 1;

    const first = engine.startCooking('philly_cheesesteak');
    expect(first.ok).toBe(true);
    expect(engine.inventory.steak).toBe(0);
    expect(engine.inventory.hoagie_roll).toBe(0);

    // Second attempt must fail cleanly without going negative
    const second = engine.startCooking('philly_cheesesteak');
    expect(second.ok).toBe(false);
    expect(engine.inventory.steak).toBe(0);
  });

  it('runs cooking timers, cheese finish step, burning, and serving transitions', () => {
    const engine = new SimulationEngine('career');
    engine.startNewGame('career', true);

    const cust = engine.spawnCustomer()!;
    cust.state = 'queue_order';
    const ticket = engine.takeOrder(cust.id)!;
    // Force ticket to a single Cheesesteak Whiz for deterministic test
    ticket.items = [
      {
        uid: 'test_item_1',
        menuItemId: 'cheesesteak_whiz',
        name: 'Whiz Classic',
        station: 'grill',
        fulfilled: false,
        accuracyScore: 1,
      },
    ];
    ticket.totalPrice = 11.99;

    const startRes = engine.startCooking('cheesesteak_whiz', 0, ticket.id);
    expect(startRes.ok).toBe(true);
    expect(engine.grillSlots[0].status).toBe('cooking');

    // Step simulation until grill finishes searing
    for (let i = 0; i < 40; i++) {
      engine.tick(0.2);
    }
    expect(engine.grillSlots[0].status).toBe('needs_finish');

    // Apply wrong cheese -> produces philly_cheesesteak, then test correct cheese on slot 1
    const wrongRes = engine.finishSlotToTray(engine.grillSlots[0], 'white_american');
    expect(wrongRes.ok).toBe(true);
    expect(wrongRes.producedItemId).toBe('philly_cheesesteak');

    // Cook again with correct Philly Whiz
    engine.startCooking('cheesesteak_whiz', 0, ticket.id);
    for (let i = 0; i < 40; i++) {
      engine.tick(0.2);
    }
    const rightRes = engine.finishSlotToTray(engine.grillSlots[0], 'cheez_whiz');
    expect(rightRes.ok).toBe(true);
    expect(rightRes.producedItemId).toBe('cheesesteak_whiz');
    expect(ticket.status).toBe('ready');

    const cashBefore = engine.cash;
    const serveRes = engine.serveOrder(ticket.id, false);
    expect(serveRes.ok).toBe(true);
    expect(ticket.status).toBe('served');
    expect(engine.cash).toBeGreaterThan(cashBefore);
    expect(engine.currentLedger.ordersCompleted).toBe(1);
  });

  it('detects burned food and tracks waste cost when ignored', () => {
    const engine = new SimulationEngine('career');
    engine.startNewGame('career', true);

    engine.startCooking('regular_fries', 0);
    // Advance well past cookTimeSec (4.5) + burnGraceSec (5.0)
    for (let i = 0; i < 65; i++) {
      engine.tick(0.2);
    }
    expect(engine.fryerSlots[0].status).toBe('burned');

    const cleared = engine.discardBurnedOrSlot(engine.fryerSlots[0].id);
    expect(cleared).toBe(true);
    expect(engine.fryerSlots[0].status).toBe('empty');
    expect(engine.currentLedger.wasteCost).toBeGreaterThan(0);
  });

  it('reconciles Net Profit = Total Revenue - Operating Expenses accurately', () => {
    const engine = new SimulationEngine('career');
    engine.startNewGame('career', true);

    engine.currentLedger.grossRevenue = 150.0;
    engine.currentLedger.tipsEarned = 22.5;
    engine.currentLedger.foodCost = 44.2;
    engine.currentLedger.wasteCost = 3.3;

    const ledger = engine.finishDay();
    const expectedRevenue = round2(150.0 + 22.5);
    const expectedExpenses = round2(44.2 + ledger.wagesCost + ledger.rentAndUtilities + ledger.maintenanceCost + 3.3);
    expect(ledger.netProfit).toBe(round2(expectedRevenue - expectedExpenses));
  });

  it('applies equipment upgrades with real gameplay slot & capacity benefits', () => {
    const engine = new SimulationEngine('career');
    engine.startNewGame('career', true);
    engine.cash = 1000;

    expect(engine.grillSlots.length).toBe(2);
    const up = engine.purchaseUpgrade('grill');
    expect(up.ok).toBe(true);
    expect(engine.equipmentLevels.grill).toBe(2);

    engine.setupDayState();
    expect(engine.grillSlots.length).toBe(3);
  });

  it('persists and loads versioned save files safely while rejecting corrupt JSON', () => {
    const storage = new MemoryStorage();
    const engine = new SimulationEngine('career');
    engine.startNewGame('career', true);
    engine.day = 4;
    engine.cash = 777.5;
    engine.stats.totalOrdersServed = 29;

    const saved = saveGameState(engine.toSaveState(), storage);
    expect(saved).toBe(true);

    const loaded = loadGameState('career', storage);
    expect(loaded).not.toBeNull();
    expect(loaded!.day).toBe(4);
    expect(loaded!.cash).toBe(777.5);
    expect(loaded!.stats.totalOrdersServed).toBe(29);

    // Corrupt save test
    storage.setItem('philly_hustle_save_v1_career', '{broken json');
    expect(loadGameState('career', storage)).toBeNull();
    expect(isValidSaveState({ version: 999 })).toBe(false);
  });

  it('activates husband-and-wife Phil Mode with Maria and resolves events', () => {
    const engine = new SimulationEngine('phil_mode');
    engine.startNewGame('phil_mode', true);

    expect(engine.employees.length).toBe(1);
    expect(engine.employees[0].role).toBe('partner');
    expect(engine.employees[0].dailyWage).toBe(0);

    // Advance day to test event resolution
    engine.finishDay();
    expect(engine.phase).toBe('eod');

    const { triggeredEvent } = engine.advanceToNextDay();
    expect(engine.day).toBe(2);
    expect(triggeredEvent).not.toBeNull();
    expect(engine.phase).toBe('event');

    engine.resolveEventChoice(0);
    expect(engine.phase).toBe('playing');
    expect(engine.activeEvent).toBeNull();
  });
});
