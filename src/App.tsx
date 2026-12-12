import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  DollarSign,
  FastForward,
  HelpCircle,
  Pause,
  Play,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundManager } from './audio/SoundManager';
import { STAGES } from './engine/configLoader';
import {
  GameSettings,
  loadGameState,
  loadSettings,
  saveGameState,
  saveSettings,
} from './engine/SaveManager';
import { SimulationEngine } from './engine/SimulationEngine';
import { GameMode, StationId } from './engine/types';
import { PhaserCanvas } from './game/PhaserCanvas';
import { EndOfDayModal } from './ui/EndOfDayModal';
import { EventModal } from './ui/EventModal';
import { SettingsAndHelpModal } from './ui/SettingsAndHelpModal';
import { StationDrawer } from './ui/StationDrawer';
import { TicketRail } from './ui/TicketRail';
import { TitleScreen } from './ui/TitleScreen';

export const App: React.FC = () => {
  const engine = useMemo(() => new SimulationEngine('career'), []);
  const [, setTickVersion] = useState(0);
  const [activeStation, setActiveStation] = useState<StationId>('grill');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);

  const forceSync = useCallback(() => {
    setTickVersion((v) => (v + 1) % 1000000);
  }, []);

  useEffect(() => {
    soundManager.updateSettings(settings);
    saveSettings(settings);
  }, [settings]);

  // Auto-save whenever entering EOD or returning to title
  useEffect(() => {
    if (engine.phase === 'eod') {
      saveGameState(engine.toSaveState());
    }
  }, [engine, engine.phase, engine.day]);

  const handleStartNew = (mode: GameMode) => {
    engine.startNewGame(mode, true);
    saveGameState(engine.toSaveState());
    soundManager.unlockAndStartMusic();
    setActiveStation('grill');
    forceSync();
  };

  const handleContinue = (mode: GameMode) => {
    const saved = loadGameState(mode);
    if (saved) {
      engine.loadFromSave(saved);
    } else {
      engine.startNewGame(mode, true);
    }
    soundManager.unlockAndStartMusic();
    setActiveStation('grill');
    forceSync();
  };

  const handleSelectStation = useCallback(
    (station: StationId) => {
      setActiveStation(station);
      forceSync();
    },
    [forceSync]
  );

  const handleQuickStartItem = (menuItemId: string, ticketId: string) => {
    const res = engine.startCooking(menuItemId, undefined, ticketId);
    if (!res.ok) {
      // Switch drawer to show station status if busy or missing stock
      const slots = engine.grillSlots;
      void slots;
    }
    forceSync();
  };

  const handleServeTicket = (ticketId: string, allowSubstitute: boolean) => {
    engine.serveOrder(ticketId, allowSubstitute);
    forceSync();
  };

  const handleTogglePause = () => {
    if (engine.phase === 'playing') {
      engine.phase = 'paused';
    } else if (engine.phase === 'paused') {
      engine.phase = 'playing';
    }
    forceSync();
  };

  const handleToggleSpeed = () => {
    engine.speedMultiplier = engine.speedMultiplier === 1 ? 2 : engine.speedMultiplier === 2 ? 3 : 1;
    forceSync();
  };

  const handleReturnToTitle = () => {
    saveGameState(engine.toSaveState());
    engine.phase = 'title';
    forceSync();
  };

  const stageCfg = STAGES.find((s) => s.stage === engine.stage) ?? STAGES[0];

  if (engine.phase === 'title') {
    return (
      <>
        <TitleScreen
          onStartNew={handleStartNew}
          onContinue={handleContinue}
          onOpenSettings={() => setShowSettings(true)}
        />
        {showSettings && (
          <SettingsAndHelpModal
            settings={settings}
            inGame={false}
            onChangeSettings={setSettings}
            onClose={() => setShowSettings(false)}
          />
        )}
      </>
    );
  }

  return (
    <div className="game-shell">
      {/* Top HUD */}
      <header className="hud-bar">
        <div className="hud-brand">
          <img
            src="/assets/philly-whiz-meal.jpg"
            alt="Phil's Cheesesteak"
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              objectFit: 'cover',
              border: '1.5px solid #F4A226',
            }}
          />
          <div className="hud-logo-badge">THE PHILLY HUSTLE</div>
          <div style={{ fontSize: 12, lineHeight: 1.2 }}>
            <div style={{ fontWeight: 800, color: '#FAF3E0' }}>
              Day {engine.day} • {stageCfg.name}
            </div>
            <div style={{ fontSize: 11, color: '#94A3B8' }}>
              {engine.ownerOverrides.promoMessage}
            </div>
          </div>
        </div>

        <div className="hud-stats">
          <div className="hud-pill font-mono">
            <Clock size={14} color="#F4A226" />
            <strong>{engine.getFormattedClock()}</strong>
          </div>
          <div className="hud-pill font-mono">
            <DollarSign size={14} color="#10B981" />
            <strong>${engine.cash.toFixed(2)}</strong>
          </div>
          <div className="hud-pill">
            <Star size={14} color="#FBBF24" fill="#FBBF24" />
            <strong>{engine.getStarRating().toFixed(1)}</strong>
          </div>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className={`btn btn-sm ${engine.phase === 'paused' ? 'btn-emerald' : 'btn-ghost'}`}
            onClick={handleTogglePause}
            aria-label={engine.phase === 'paused' ? 'Resume game' : 'Pause game'}
          >
            {engine.phase === 'paused' ? <Play size={13} /> : <Pause size={13} />}
            {engine.phase === 'paused' ? 'Resume' : 'Pause'}
          </button>

          <button
            type="button"
            className={`btn btn-sm ${engine.speedMultiplier > 1 ? 'btn-primary' : 'btn-ghost'}`}
            onClick={handleToggleSpeed}
          >
            <FastForward size={13} /> {engine.speedMultiplier}x
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              setSettings((s) => ({ ...s, sfxEnabled: !s.sfxEnabled, musicEnabled: !s.sfxEnabled }))
            }
            aria-label="Toggle sound"
          >
            {settings.sfxEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              if (engine.phase === 'playing') engine.phase = 'paused';
              setShowSettings(true);
              forceSync();
            }}
          >
            <HelpCircle size={14} /> Menu
          </button>
        </div>
      </header>

      {/* Kitchen Ticket Rail */}
      <TicketRail
        tickets={engine.tickets}
        readyTray={engine.readyTray}
        selectedTicketId={selectedTicketId}
        onSelectTicket={(id) => setSelectedTicketId(id)}
        onQuickStartItem={handleQuickStartItem}
        onServeTicket={handleServeTicket}
      />

      {/* Interactive 2D Restaurant Floor */}
      <main className="canvas-stage">
        <PhaserCanvas
          engine={engine}
          reducedMotion={settings.reducedMotion}
          onSelectStation={handleSelectStation}
          onSyncHud={forceSync}
        />

        {engine.phase === 'paused' && !showSettings && (
          <div className="overlay-backdrop" style={{ position: 'absolute' }}>
            <div className="info-box" style={{ textAlign: 'center', minWidth: 260, borderColor: '#F4A226' }}>
              <h3 className="font-display" style={{ fontSize: 30, margin: '0 0 8px' }}>
                SHIFT PAUSED
              </h3>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button type="button" className="btn btn-emerald" onClick={handleTogglePause}>
                  <Play size={14} /> Resume Shift
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setShowSettings(true)}>
                  Options
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Station Controls */}
      <StationDrawer
        engine={engine}
        activeStation={activeStation}
        onSelectStation={handleSelectStation}
        onAction={forceSync}
      />

      {/* "A Day in Phil's Shoes" Event Modal */}
      {engine.phase === 'event' && engine.activeEvent && (
        <EventModal
          event={engine.activeEvent}
          day={engine.day}
          onChoose={(idx) => {
            engine.resolveEventChoice(idx);
            forceSync();
          }}
        />
      )}

      {/* End of Day P&L & Reinvestment */}
      {engine.phase === 'eod' && (
        <EndOfDayModal
          engine={engine}
          ledger={engine.currentLedger}
          onUpdate={() => {
            saveGameState(engine.toSaveState());
            forceSync();
          }}
          onStartNextDay={() => {
            engine.advanceToNextDay();
            saveGameState(engine.toSaveState());
            forceSync();
          }}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {/* Settings & Help Modal */}
      {showSettings && (
        <SettingsAndHelpModal
          settings={settings}
          inGame={true}
          onChangeSettings={setSettings}
          onSaveNow={() => {
            saveGameState(engine.toSaveState());
            setShowSettings(false);
          }}
          onRestartMode={() => {
            engine.startNewGame(engine.mode, true);
            saveGameState(engine.toSaveState());
            setShowSettings(false);
            forceSync();
          }}
          onFinishShiftEarly={() => {
            engine.finishDay();
            saveGameState(engine.toSaveState());
            setShowSettings(false);
            forceSync();
          }}
          onReturnToTitle={() => {
            setShowSettings(false);
            handleReturnToTitle();
          }}
          onClose={() => {
            setShowSettings(false);
            if (engine.phase === 'paused') {
              engine.phase = 'playing';
              forceSync();
            }
          }}
        />
      )}
    </div>
  );
};
