import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Check,
  DollarSign,
  ExternalLink,
  Package,
  Play,
  Settings,
  ShoppingBag,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  BRANDING,
  EMPLOYEE_ROLES,
  EQUIPMENT_CATEGORIES,
  INGREDIENTS,
  MENU_ITEMS,
  STAGES,
  SUPPLIERS,
  getSupplierById,
} from '../engine/configLoader';
import { round2, SimulationEngine } from '../engine/SimulationEngine';
import { DailyLedger } from '../engine/types';

interface EndOfDayModalProps {
  engine: SimulationEngine;
  ledger: DailyLedger;
  onUpdate: () => void;
  onStartNextDay: () => void;
  onReturnToTitle: () => void;
}

type EodTab = 'pnl' | 'supplies' | 'upgrades' | 'staff' | 'owner' | 'records';

export const EndOfDayModal: React.FC<EndOfDayModalProps> = ({
  engine,
  ledger,
  onUpdate,
  onStartNextDay,
  onReturnToTitle,
}) => {
  const [tab, setTab] = useState<EodTab>('pnl');
  const [notice, setNotice] = useState<string | null>(null);

  const stageInfo = STAGES.find((s) => s.stage === engine.stage) ?? STAGES[0];
  const supplier = getSupplierById(engine.selectedSupplierId);
  const storageCap = engine.getStorageCapacity();

  const totalRevenue = round2(
    ledger.grossRevenue + ledger.tipsEarned + Math.max(0, ledger.eventDeltaCash)
  );
  const totalExpenses = round2(
    ledger.foodCost +
      ledger.wagesCost +
      ledger.rentAndUtilities +
      ledger.maintenanceCost +
      ledger.wasteCost +
      Math.max(0, -ledger.eventDeltaCash)
  );

  const flashNotice = (msg: string) => {
    setNotice(msg);
  };

  return (
    <div className="overlay-backdrop">
      <motion.div
        className="modal-card"
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src="/assets/philly-whiz-meal.jpg"
              alt="Philly Cheesesteak Whiz"
              style={{
                width: 46,
                height: 46,
                borderRadius: 10,
                objectFit: 'cover',
                border: '2px solid #F4A226',
              }}
            />
            <div>
              <div style={{ fontSize: 11, color: '#F4A226', fontWeight: 800 }}>
                DAY {ledger.day} COMPLETE • STAGE {engine.stage}: {stageInfo.name.toUpperCase()}
              </div>
              <h2 className="font-display" style={{ margin: 0, fontSize: 28 }}>
                CLOSING REPORT &amp; REINVESTMENT
              </h2>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <div className="hud-pill">
              <DollarSign size={14} color="#10B981" />
              Cash: <strong>${engine.cash.toFixed(2)}</strong>
            </div>
            <div className="hud-pill">
              ★ <strong>{engine.getStarRating().toFixed(1)}</strong>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: '10px 20px',
            background: '#161b22',
            borderBottom: '1px solid #303947',
            overflowX: 'auto',
          }}
        >
          <button
            type="button"
            className={`station-tab ${tab === 'pnl' ? 'active' : ''}`}
            onClick={() => setTab('pnl')}
          >
            <TrendingUp size={13} /> Daily P&amp;L
          </button>
          <button
            type="button"
            className={`station-tab ${tab === 'supplies' ? 'active' : ''}`}
            onClick={() => setTab('supplies')}
          >
            <ShoppingBag size={13} /> Supplies &amp; Suppliers
          </button>
          <button
            type="button"
            className={`station-tab ${tab === 'upgrades' ? 'active' : ''}`}
            onClick={() => setTab('upgrades')}
          >
            <Wrench size={13} /> Equipment Upgrades
          </button>
          <button
            type="button"
            className={`station-tab ${tab === 'staff' ? 'active' : ''}`}
            onClick={() => setTab('staff')}
          >
            <Users size={13} /> Staff ({engine.employees.length})
          </button>
          <button
            type="button"
            className={`station-tab ${tab === 'records' ? 'active' : ''}`}
            onClick={() => setTab('records')}
          >
            <Award size={13} /> Records &amp; Beat Phil
          </button>
          <button
            type="button"
            className={`station-tab ${tab === 'owner' ? 'active' : ''}`}
            onClick={() => setTab('owner')}
          >
            <Settings size={13} /> Owner Config
          </button>
        </div>

        <div className="modal-body">
          {(engine.stage >= 6 || ledger.netProfit > BRANDING.realPhilBenchmark.bestDayProfit) && (
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(158,42,43,0.35), rgba(244,162,38,0.22))',
                border: '2px solid #F4A226',
                color: '#FEF3C7',
                padding: '10px 14px',
                borderRadius: 10,
                fontSize: 13,
                fontWeight: 800,
                marginBottom: 14,
              }}
            >
              ★ {engine.stage >= 6 ? "BAKERSFIELD'S CHEESESTEAK KING UNLOCKED! " : ''}
              {ledger.netProfit > BRANDING.realPhilBenchmark.bestDayProfit
                ? `YOU BEAT REAL PHIL'S $${BRANDING.realPhilBenchmark.bestDayProfit} DAILY PROFIT RECORD!`
                : ''}
            </div>
          )}

          {notice && (
            <div
              style={{
                background: 'rgba(244,162,38,0.16)',
                border: '1px solid #F4A226',
                color: '#FDE68A',
                padding: '8px 12px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                marginBottom: 12,
              }}
            >
              {notice}
            </div>
          )}

          {tab === 'pnl' && (
            <div className="grid-2">
              <div className="info-box">
                <h3 style={{ marginTop: 0, color: '#F4A226', fontSize: 15 }}>
                  Profit &amp; Loss Statement (Day {ledger.day})
                </h3>
                <table className="ledger-table">
                  <tbody>
                    <tr>
                      <td>Food &amp; Drink Sales ({ledger.ordersCompleted} orders)</td>
                      <td style={{ textAlign: 'right', color: '#10B981' }}>+${ledger.grossRevenue.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>Customer Tips ({ledger.perfectOrders} perfect)</td>
                      <td style={{ textAlign: 'right', color: '#10B981' }}>+${ledger.tipsEarned.toFixed(2)}</td>
                    </tr>
                    {ledger.eventDeltaCash > 0 && (
                      <tr>
                        <td>Catering / Event Revenue</td>
                        <td style={{ textAlign: 'right', color: '#10B981' }}>+${ledger.eventDeltaCash.toFixed(2)}</td>
                      </tr>
                    )}
                    <tr>
                      <td>
                        <strong>Total Revenue</strong>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>${totalRevenue.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>Ingredient Food Cost (COGS)</td>
                      <td style={{ textAlign: 'right', color: '#FCA5A5' }}>-${ledger.foodCost.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>Employee Wages</td>
                      <td style={{ textAlign: 'right', color: '#FCA5A5' }}>-${ledger.wagesCost.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>19th St Rent &amp; Utilities</td>
                      <td style={{ textAlign: 'right', color: '#FCA5A5' }}>-${ledger.rentAndUtilities.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>Equipment Maintenance</td>
                      <td style={{ textAlign: 'right', color: '#FCA5A5' }}>-${ledger.maintenanceCost.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>Burned / Wasted Food</td>
                      <td style={{ textAlign: 'right', color: '#FCA5A5' }}>-${ledger.wasteCost.toFixed(2)}</td>
                    </tr>
                    {ledger.eventDeltaCash < 0 && (
                      <tr>
                        <td>Event Operating Costs</td>
                        <td style={{ textAlign: 'right', color: '#FCA5A5' }}>
                          -${Math.abs(ledger.eventDeltaCash).toFixed(2)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td>
                        <strong>Total Operating Expenses</strong>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>-${totalExpenses.toFixed(2)}</td>
                    </tr>
                    <tr className="total">
                      <td>Net Profit (Revenue − Expenses)</td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: ledger.netProfit >= 0 ? '#10B981' : '#EF4444',
                        }}
                      >
                        {ledger.netProfit >= 0 ? '+' : '-'}${Math.abs(ledger.netProfit).toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="info-box">
                  <h3 style={{ marginTop: 0, color: '#F4A226', fontSize: 15 }}>Shift Performance</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13 }}>
                    <div>Orders Served: <strong>{ledger.ordersCompleted}</strong></div>
                    <div>Missed / Walkouts: <strong>{ledger.ordersMissed}</strong></div>
                    <div>Perfect Orders: <strong>{ledger.perfectOrders}</strong></div>
                    <div>Perfect Streak: <strong>{engine.stats.bestPerfectStreak}</strong></div>
                    <div>Total Career Orders: <strong>{engine.stats.totalOrdersServed}</strong></div>
                    <div>Reputation: <strong>{engine.reputation.toFixed(1)} / 100</strong></div>
                  </div>
                </div>

                <div className="info-box" style={{ borderColor: '#9E2A2B' }}>
                  <h4 style={{ margin: '0 0 6px', color: '#F4A226' }}>Quick Prep Before Opening</h4>
                  <p style={{ fontSize: 12, color: '#CBD5E1', margin: '0 0 10px' }}>
                    Make sure ribeye, hoagie rolls, Cheez Whiz, and fries are stocked before tomorrow’s 10:30 AM rush!
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      const res = engine.autoRestockEssential();
                      onUpdate();
                      flashNotice(
                        res.packsBought > 0
                          ? `Restocked ${res.packsBought} low-stock packs for $${res.spent.toFixed(2)}!`
                          : 'All essential pantry items are already well-stocked!'
                      );
                    }}
                  >
                    <Package size={14} /> Auto-Restock Low Ingredients
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'supplies' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <h4 style={{ margin: '0 0 8px', color: '#F4A226' }}>Choose Food Supplier</h4>
                <div className="grid-3">
                  {SUPPLIERS.map((s) => {
                    const active = engine.selectedSupplierId === s.id;
                    return (
                      <div
                        key={s.id}
                        className="info-box"
                        style={{ borderColor: active ? '#F4A226' : '#303947' }}
                      >
                        <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 4 }}>{s.name}</div>
                        <p style={{ fontSize: 11, color: '#94A3B8', margin: '0 0 8px' }}>{s.tagline}</p>
                        <button
                          type="button"
                          className={active ? 'btn btn-emerald btn-sm' : 'btn btn-ghost btn-sm'}
                          onClick={() => {
                            engine.selectedSupplierId = s.id;
                            onUpdate();
                            flashNotice(`Switched supplier to ${s.name}.`);
                          }}
                        >
                          {active ? 'Selected Supplier' : 'Select Supplier'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <h4 style={{ margin: 0, color: '#F4A226' }}>
                    Pantry &amp; Walk-In Stock (Cap: {storageCap} per item)
                  </h4>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      const res = engine.autoRestockEssential();
                      onUpdate();
                      flashNotice(`Restocked ${res.packsBought} packs ($${res.spent.toFixed(2)}).`);
                    }}
                  >
                    Auto-Restock Essentials
                  </button>
                </div>

                <div className="grid-3">
                  {INGREDIENTS.map((ing) => {
                    const qty = engine.inventory[ing.id] ?? 0;
                    const packPrice = round2(ing.baseCost * supplier.costMultiplier);
                    return (
                      <div key={ing.id} className="info-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 12 }}>{ing.name}</div>
                          <div style={{ fontSize: 11, color: qty < 6 ? '#FCA5A5' : '#94A3B8' }}>
                            Stock: <strong>{qty}</strong> / {storageCap} {ing.unit}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-brick btn-sm"
                          disabled={qty >= storageCap || (engine.mode !== 'sandbox' && engine.cash < packPrice)}
                          onClick={() => {
                            const r = engine.buyIngredientPack(ing.id, 1);
                            onUpdate();
                            if (!r.ok && r.reason) flashNotice(r.reason);
                          }}
                        >
                          +{ing.packSize} (${packPrice.toFixed(2)})
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="grid-2">
              {EQUIPMENT_CATEGORIES.map((cat) => {
                const currentLevel = engine.equipmentLevels[cat.id] ?? 1;
                const currentCfg = cat.levels.find((l) => l.level === currentLevel) ?? cat.levels[0];
                const nextCfg = cat.levels.find((l) => l.level === currentLevel + 1);
                const stageLocked = nextCfg && engine.stage < nextCfg.unlockStage && engine.mode !== 'sandbox';

                return (
                  <div key={cat.id} className="info-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ color: '#F4A226', fontSize: 14 }}>{cat.name}</strong>
                        <span style={{ fontSize: 11, color: '#94A3B8' }}>
                          Lv {currentLevel} / {cat.levels.length}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, marginTop: 3 }}>{currentCfg.name}</div>
                      <p style={{ fontSize: 11, color: '#94A3B8', margin: '4px 0 0' }}>{cat.description}</p>
                    </div>

                    {nextCfg ? (
                      <div style={{ borderTop: '1px solid #262e3a', paddingTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ fontSize: 11 }}>
                          Next: <strong>{nextCfg.name}</strong>
                          {stageLocked && (
                            <div style={{ color: '#FCA5A5' }}>Requires Stage {nextCfg.unlockStage}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={Boolean(stageLocked) || (engine.mode !== 'sandbox' && engine.cash < nextCfg.cost)}
                          onClick={() => {
                            const r = engine.purchaseUpgrade(cat.id);
                            onUpdate();
                            flashNotice(r.ok ? `Upgraded ${cat.name} to ${nextCfg.name}!` : r.reason ?? 'Cannot upgrade');
                          }}
                        >
                          Buy ${nextCfg.cost}
                        </button>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: '#10B981', fontWeight: 700 }}>
                        ✓ Max Commercial Tier Installed
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'staff' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {engine.mode === 'phil_mode' && (
                <div className="info-box" style={{ borderColor: '#34D399' }}>
                  <strong>Phil Mode Active:</strong> You and co-owner Maria run 19th Street together as a husband-and-wife team with zero outside payroll!
                </div>
              )}

              <div className="grid-2">
                {EMPLOYEE_ROLES.filter((r) => !r.philModeOnly || engine.mode === 'phil_mode').map((role) => {
                  const hired = engine.employees.find((e) => e.roleId === role.id);
                  const stageLocked = engine.stage < role.unlockStage && engine.mode !== 'sandbox';

                  return (
                    <div key={role.id} className="info-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ fontSize: 14, color: role.color }}>{role.name}</strong>
                          <span style={{ fontSize: 11, color: '#94A3B8' }}>
                            Wage: ${role.dailyWage}/day
                          </span>
                        </div>
                        <p style={{ fontSize: 12, color: '#CBD5E1', margin: '4px 0 0' }}>{role.description}</p>
                      </div>

                      {hired ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, borderTop: '1px solid #262e3a', paddingTop: 8 }}>
                          <span style={{ fontSize: 11, color: '#10B981', fontWeight: 700 }}>
                            Active • Training Lv {hired.trainingLevel}/3 (Spd {hired.speed.toFixed(2)}x)
                          </span>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={hired.trainingLevel >= 3}
                              onClick={() => {
                                const r = engine.trainEmployee(hired.id);
                                onUpdate();
                                flashNotice(r.ok ? `Trained ${hired.name}!` : r.reason ?? 'Failed');
                              }}
                            >
                              Train (${75 * hired.trainingLevel})
                            </button>
                            {hired.role !== 'partner' && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => {
                                  engine.fireEmployee(hired.id);
                                  onUpdate();
                                }}
                              >
                                Release
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #262e3a', paddingTop: 8 }}>
                          <span style={{ fontSize: 11, color: '#94A3B8' }}>
                            {stageLocked ? `Unlocks Stage ${role.unlockStage}` : `Hire Bonus: $${role.hireCost}`}
                          </span>
                          <button
                            type="button"
                            className="btn btn-emerald btn-sm"
                            disabled={
                              engine.mode === 'phil_mode' ||
                              stageLocked ||
                              (engine.mode !== 'sandbox' && engine.cash < role.hireCost)
                            }
                            onClick={() => {
                              const r = engine.hireEmployee(role.id);
                              onUpdate();
                              flashNotice(r.ok ? `Hired ${role.name}!` : r.reason ?? 'Cannot hire');
                            }}
                          >
                            Hire (${role.hireCost})
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'records' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="info-box" style={{ borderColor: '#F4A226' }}>
                <h4 style={{ margin: '0 0 8px', color: '#F4A226' }}>Beat Real Phil Benchmark (Local Records)</h4>
                <div className="grid-3" style={{ fontSize: 13 }}>
                  <div>
                    Real Phil Best Day Profit: <strong>${BRANDING.realPhilBenchmark.bestDayProfit}</strong>
                    <div style={{ fontSize: 11, color: '#94A3B8' }}>
                      Your Best: <strong>${engine.stats.highestDailyProfit.toFixed(2)}</strong>
                    </div>
                  </div>
                  <div>
                    Best Daily Revenue: <strong>${engine.stats.highestDailyRevenue.toFixed(2)}</strong>
                    <div style={{ fontSize: 11, color: '#94A3B8' }}>
                      Total Tips: <strong>${engine.stats.totalTips.toFixed(2)}</strong>
                    </div>
                  </div>
                  <div>
                    Longest Perfect Streak: <strong>{engine.stats.bestPerfectStreak}</strong>
                    <div style={{ fontSize: 11, color: '#94A3B8' }}>
                      Fastest Order: <strong>{engine.stats.fastestOrderSec ? `${engine.stats.fastestOrderSec.toFixed(1)}s` : '—'}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid-3">
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = engine.unlockedAchievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className="info-box"
                      style={{
                        opacity: unlocked ? 1 : 0.55,
                        borderColor: unlocked ? '#10B981' : '#303947',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 13, color: unlocked ? '#34D399' : '#CBD5E1' }}>
                          {ach.name}
                        </strong>
                        {unlocked && <Check size={14} color="#34D399" />}
                      </div>
                      <p style={{ fontSize: 11, color: '#94A3B8', margin: '4px 0 0' }}>{ach.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'owner' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="info-box">
                <h4 style={{ margin: '0 0 6px', color: '#F4A226' }}>Owner &amp; COAI Configuration</h4>
                <p style={{ fontSize: 12, color: '#94A3B8', margin: '0 0 10px' }}>
                  {BRANDING.rewardsConfig.ownerNotice}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <label style={{ fontSize: 12 }}>
                    Promo Banner Text:
                    <input
                      type="text"
                      value={engine.ownerOverrides.promoMessage}
                      onChange={(e) => {
                        engine.ownerOverrides.promoMessage = e.target.value;
                        onUpdate();
                      }}
                      style={{
                        width: '100%',
                        marginTop: 4,
                        padding: '6px 8px',
                        borderRadius: 6,
                        background: '#0f1318',
                        color: '#FAF3E0',
                        border: '1px solid #303947',
                      }}
                    />
                  </label>

                  <label style={{ fontSize: 12 }}>
                    Customer Traffic / Difficulty ({engine.ownerOverrides.difficultyMultiplier.toFixed(2)}x):
                    <input
                      type="range"
                      min={0.7}
                      max={1.5}
                      step={0.1}
                      value={engine.ownerOverrides.difficultyMultiplier}
                      onChange={(e) => {
                        engine.ownerOverrides.difficultyMultiplier = Number(e.target.value);
                        onUpdate();
                      }}
                      style={{ width: '100%' }}
                    />
                  </label>
                </div>
              </div>

              <div className="info-box">
                <h4 style={{ margin: '0 0 8px', color: '#F4A226' }}>Menu Availability &amp; Authentic Pricing</h4>
                <div className="grid-3">
                  {MENU_ITEMS.map((item) => {
                    const enabled = !engine.ownerOverrides.disabledMenuIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 12,
                          padding: '4px 6px',
                          background: '#161b22',
                          borderRadius: 6,
                        }}
                      >
                        <span>
                          {item.name} (${item.price.toFixed(2)}){' '}
                          {!item.isAuthenticPrice && (
                            <span style={{ fontSize: 10, color: '#94A3B8' }}>[Provisional]</span>
                          )}
                        </span>
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) => {
                            if (e.target.checked) {
                              engine.ownerOverrides.disabledMenuIds = engine.ownerOverrides.disabledMenuIds.filter(
                                (id) => id !== item.id
                              );
                            } else {
                              engine.ownerOverrides.disabledMenuIds = [
                                ...engine.ownerOverrides.disabledMenuIds,
                                item.id,
                              ];
                            }
                            onUpdate();
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <a
              href={BRANDING.restaurant.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-sm"
              style={{ textDecoration: 'none' }}
            >
              Visit bakersfieldcheesesteak.com <ExternalLink size={12} />
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onReturnToTitle}>
              Save &amp; Main Menu
            </button>
          </div>

          <button type="button" className="btn btn-emerald" onClick={onStartNextDay}>
            <Play size={15} /> Open Day {engine.day + 1} (10:30 AM)
          </button>
        </div>
      </motion.div>
    </div>
  );
};
