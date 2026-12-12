import React from 'react';
import { HelpCircle, RotateCcw, Save, Volume2, VolumeX, X } from 'lucide-react';
import { GameSettings } from '../engine/SaveManager';

interface SettingsAndHelpModalProps {
  settings: GameSettings;
  inGame: boolean;
  onChangeSettings: (next: GameSettings) => void;
  onSaveNow?: () => void;
  onRestartMode?: () => void;
  onFinishShiftEarly?: () => void;
  onReturnToTitle?: () => void;
  onClose: () => void;
}

export const SettingsAndHelpModal: React.FC<SettingsAndHelpModalProps> = ({
  settings,
  inGame,
  onChangeSettings,
  onSaveNow,
  onRestartMode,
  onFinishShiftEarly,
  onReturnToTitle,
  onClose,
}) => {
  return (
    <div className="overlay-backdrop">
      <div className="modal-card" style={{ maxWidth: 620 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HelpCircle size={18} color="#F4A226" />
            <h3 style={{ margin: 0 }}>Controls, Audio &amp; Quick Guide</h3>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={14} /> Close
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Audio & Accessibility */}
          <div className="info-box">
            <h4 style={{ margin: '0 0 10px', color: '#F4A226' }}>Audio &amp; Accessibility</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {settings.sfxEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />} Sound Effects (Grill, Register, Bells)
                </span>
                <input
                  type="checkbox"
                  checked={settings.sfxEnabled}
                  onChange={(e) => onChangeSettings({ ...settings, sfxEnabled: e.target.checked })}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <span>SFX Volume ({Math.round(settings.sfxVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => onChangeSettings({ ...settings, sfxVolume: Number(e.target.value) })}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <span>Background Diner Groove Music</span>
                <input
                  type="checkbox"
                  checked={settings.musicEnabled}
                  onChange={(e) => onChangeSettings({ ...settings, musicEnabled: e.target.checked })}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <span>Music Volume ({Math.round(settings.musicVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => onChangeSettings({ ...settings, musicVolume: Number(e.target.value) })}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <span>Reduced Motion (Minimizes particle &amp; walk animations)</span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => onChangeSettings({ ...settings, reducedMotion: e.target.checked })}
                />
              </label>
            </div>
          </div>

          {/* Quick How-To */}
          <div className="info-box">
            <h4 style={{ margin: '0 0 8px', color: '#F4A226' }}>How to Run 19th Street</h4>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.65, color: '#CBD5E1' }}>
              <li><strong>Click Register</strong> (or press Take Order) when customers arrive in line.</li>
              <li><strong>Cook Tickets:</strong> Click <em>Cook</em> on any Kitchen Ticket, or click a station directly.</li>
              <li><strong>Real Cheese Accuracy:</strong> On the Flat-Top Grill, flip sizzling ribeye for a quality tip boost, then pick <strong>+Philly Whiz</strong> or <strong>+White Amer.</strong> to match the customer’s exact order!</li>
              <li><strong>Pull Golden Fries &amp; Rings:</strong> Click ready Fryer baskets before they burn (burned items cost waste!).</li>
              <li><strong>Serve &amp; Bus Tables:</strong> Click <em>Serve</em> on green-highlighted tickets (or click the Expo/Table), then wipe dirty tables so new diners can sit.</li>
            </ul>
          </div>

          {inGame && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {onSaveNow && (
                <button type="button" className="btn btn-emerald" onClick={onSaveNow}>
                  <Save size={14} /> Save Progress
                </button>
              )}
              {onFinishShiftEarly && (
                <button type="button" className="btn btn-primary" onClick={onFinishShiftEarly}>
                  Close Shop &amp; Tally Day
                </button>
              )}
              {onRestartMode && (
                <button type="button" className="btn btn-danger" onClick={onRestartMode}>
                  <RotateCcw size={14} /> Restart Current Mode
                </button>
              )}
              {onReturnToTitle && (
                <button type="button" className="btn btn-ghost" onClick={onReturnToTitle}>
                  Save &amp; Main Menu
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
