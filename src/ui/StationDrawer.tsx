import React from 'react';
import {
  Coffee,
  Flame,
  Package,
  Refrigerator,
  Sandwich,
  Trash2,
  Utensils,
} from 'lucide-react';
import { SimulationEngine } from '../engine/SimulationEngine';
import { getMenuItemById, INGREDIENTS } from '../engine/configLoader';
import { CookingSlot, StationId } from '../engine/types';

interface StationDrawerProps {
  engine: SimulationEngine;
  activeStation: StationId;
  onSelectStation: (station: StationId) => void;
  onAction: () => void;
}

export const StationDrawer: React.FC<StationDrawerProps> = ({
  engine,
  activeStation,
  onSelectStation,
  onAction,
}) => {
  const unlockedMenu = engine.getUnlockedMenuItems();
  const grillItems = unlockedMenu.filter((m) => m.station === 'grill');
  const fryerItems = unlockedMenu.filter((m) => m.station === 'fryer');
  const prepItems = unlockedMenu.filter((m) => m.station === 'prep');
  const drinkItems = unlockedMenu.filter((m) => m.station === 'drink');

  const grillAlert = engine.grillSlots.some(
    (s) => s.status === 'needs_finish' || s.status === 'ready' || s.status === 'burned'
  );
  const fryerAlert = engine.fryerSlots.some(
    (s) => s.status === 'ready' || s.status === 'burned'
  );
  const prepAlert = engine.prepSlots.some((s) => s.status === 'ready');
  const dirtyTables = engine.tables.filter((t) => t.dirty);
  const queueCount = engine.customers.filter(
    (c) => c.state === 'queue_order' || c.state === 'entering'
  ).length;

  const renderSlotControls = (slot: CookingSlot) => {
    const item = slot.menuItemId ? getMenuItemById(slot.menuItemId) : undefined;
    const progressPct = Math.min(
      100,
      Math.round((slot.elapsedSec / Math.max(0.1, slot.cookDurationSec)) * 100)
    );
    const isSteakChoice =
      slot.menuItemId === 'philly_cheesesteak' || slot.menuItemId === 'cheesesteak_whiz';

    return (
      <div key={slot.id} className={`slot-card ${slot.status}`}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 11 }}>
            {slot.station.toUpperCase()} #{slot.index + 1}
          </div>
          <div style={{ fontSize: 11, color: '#CBD5E1' }}>
            {slot.status === 'empty'
              ? 'Open'
              : slot.status === 'burned'
              ? `BURNED ${item?.shortName ?? ''}`
              : `${item?.shortName ?? ''} (${progressPct}%)`}
          </div>
        </div>

        {slot.status === 'cooking' && slot.station === 'grill' && !slot.seasoned && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              engine.seasonGrillSlot(slot.id);
              onAction();
            }}
          >
            Flip +Tip
          </button>
        )}

        {slot.status === 'needs_finish' && (
          <div style={{ display: 'flex', gap: 4 }}>
            {isSteakChoice ? (
              <>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    engine.finishSlotToTray(slot, 'white_american');
                    onAction();
                  }}
                >
                  +White Amer.
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    engine.finishSlotToTray(slot, 'cheez_whiz');
                    onAction();
                  }}
                >
                  +Philly Whiz
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-emerald btn-sm"
                onClick={() => {
                  engine.finishSlotToTray(slot);
                  onAction();
                }}
              >
                Melt &amp; Plate
              </button>
            )}
          </div>
        )}

        {slot.status === 'ready' && (
          <button
            type="button"
            className="btn btn-emerald btn-sm"
            onClick={() => {
              engine.finishSlotToTray(slot);
              onAction();
            }}
          >
            Pull to Expo
          </button>
        )}

        {slot.status === 'burned' && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              engine.discardBurnedOrSlot(slot.id);
              onAction();
            }}
          >
            <Trash2 size={12} /> Clear
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="station-tray">
      <div className="station-tabs">
        <button
          type="button"
          className={`station-tab ${activeStation === 'grill' ? 'active' : grillAlert ? 'alert' : ''}`}
          onClick={() => onSelectStation('grill')}
        >
          <Flame size={13} /> Grill ({engine.grillSlots.filter((s) => s.status !== 'empty').length}/
          {engine.grillSlots.length})
        </button>
        <button
          type="button"
          className={`station-tab ${activeStation === 'fryer' ? 'active' : fryerAlert ? 'alert' : ''}`}
          onClick={() => onSelectStation('fryer')}
        >
          <Utensils size={13} /> Fryer ({engine.fryerSlots.filter((s) => s.status !== 'empty').length}/
          {engine.fryerSlots.length})
        </button>
        <button
          type="button"
          className={`station-tab ${activeStation === 'prep' ? 'active' : prepAlert ? 'alert' : ''}`}
          onClick={() => onSelectStation('prep')}
        >
          <Sandwich size={13} /> Cold Prep
        </button>
        <button
          type="button"
          className={`station-tab ${activeStation === 'drinks' ? 'active' : ''}`}
          onClick={() => onSelectStation('drinks')}
        >
          <Coffee size={13} /> Drinks
        </button>
        <button
          type="button"
          className={`station-tab ${activeStation === 'register' ? 'active' : queueCount > 0 ? 'alert' : ''}`}
          onClick={() => onSelectStation('register')}
        >
          Register {queueCount > 0 ? `(${queueCount})` : ''}
        </button>
        <button
          type="button"
          className={`station-tab ${activeStation === 'dining' ? 'active' : dirtyTables.length > 0 ? 'alert' : ''}`}
          onClick={() => onSelectStation('dining')}
        >
          Dining {dirtyTables.length > 0 ? `(${dirtyTables.length} Dirty)` : ''}
        </button>
        <button
          type="button"
          className={`station-tab ${activeStation === 'fridge' ? 'active' : ''}`}
          onClick={() => onSelectStation('fridge')}
        >
          <Refrigerator size={13} /> Stock
        </button>
        <button
          type="button"
          className={`station-tab ${activeStation === 'expo' ? 'active' : ''}`}
          onClick={() => onSelectStation('expo')}
        >
          <Package size={13} /> Expo Tray ({engine.readyTray.length})
        </button>
      </div>

      {/* Station-Specific Action Strip */}
      <div className="station-controls">
        {activeStation === 'grill' && (
          <>
            {engine.grillSlots.map(renderSlotControls)}
            <div style={{ width: 1, height: 28, background: '#334155' }} />
            {grillItems.map((m) => (
              <button
                key={m.id}
                type="button"
                className="btn btn-brick btn-sm"
                disabled={!engine.hasIngredientsFor(m.id)}
                onClick={() => {
                  engine.startCooking(m.id);
                  onAction();
                }}
              >
                + {m.shortName}
              </button>
            ))}
          </>
        )}

        {activeStation === 'fryer' && (
          <>
            {engine.fryerSlots.map(renderSlotControls)}
            <div style={{ width: 1, height: 28, background: '#334155' }} />
            {fryerItems.map((m) => (
              <button
                key={m.id}
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!engine.hasIngredientsFor(m.id)}
                onClick={() => {
                  engine.startCooking(m.id);
                  onAction();
                }}
              >
                Drop {m.shortName}
              </button>
            ))}
          </>
        )}

        {activeStation === 'prep' && (
          <>
            {engine.prepSlots.map(renderSlotControls)}
            {prepItems.map((m) => (
              <button
                key={m.id}
                type="button"
                className="btn btn-brick btn-sm"
                disabled={!engine.hasIngredientsFor(m.id)}
                onClick={() => {
                  engine.startCooking(m.id);
                  onAction();
                }}
              >
                Prep {m.shortName}
              </button>
            ))}
          </>
        )}

        {activeStation === 'drinks' && (
          <>
            {engine.drinkSlots.map(renderSlotControls)}
            {drinkItems.map((m) => (
              <button
                key={m.id}
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!engine.hasIngredientsFor(m.id)}
                onClick={() => {
                  engine.startCooking(m.id);
                  onAction();
                }}
              >
                Pour {m.shortName}
              </button>
            ))}
          </>
        )}

        {(activeStation === 'register' || activeStation === 'entrance') && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={queueCount === 0}
              onClick={() => {
                engine.takeOrder();
                onAction();
              }}
            >
              Take Next Order ({queueCount} waiting)
            </button>
            <span style={{ fontSize: 12, color: '#94A3B8' }}>
              Tip: You can also click the glowing Register right on the restaurant floor!
            </span>
          </div>
        )}

        {activeStation === 'dining' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {engine.tables.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`btn btn-sm ${t.dirty ? 'btn-primary' : 'btn-ghost'}`}
                disabled={!t.dirty}
                onClick={() => {
                  engine.cleanTable(t.id);
                  onAction();
                }}
              >
                Table {t.id}: {t.dirty ? 'Clean Now' : t.occupiedByCustomerId ? 'Occupied' : 'Open'}
              </button>
            ))}
          </div>
        )}

        {activeStation === 'fridge' && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {INGREDIENTS.map((ing) => {
              const qty = engine.inventory[ing.id] ?? 0;
              return (
                <span
                  key={ing.id}
                  className="hud-pill"
                  style={{
                    fontSize: 11,
                    borderColor: qty <= 3 ? '#EF4444' : '#334155',
                    color: qty <= 3 ? '#FCA5A5' : '#E2E8F0',
                  }}
                >
                  {ing.name}: <strong>{qty}</strong>
                </span>
              );
            })}
          </div>
        )}

        {activeStation === 'expo' && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {engine.readyTray.length === 0 ? (
              <span style={{ fontSize: 12, color: '#94A3B8' }}>
                Expo counter empty — pull cooked cheesesteaks, fries, and drinks here!
              </span>
            ) : (
              engine.readyTray.map((item) => (
                <span key={item.id} className="hud-pill" style={{ fontSize: 11, borderColor: '#10B981' }}>
                  ✓ {item.name}
                </span>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
