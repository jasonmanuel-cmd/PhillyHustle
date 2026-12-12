import React from 'react';
import { motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { GameEventConfig } from '../engine/types';

interface EventModalProps {
  event: GameEventConfig;
  day: number;
  onChoose: (choiceIdx: number) => void;
}

export const EventModal: React.FC<EventModalProps> = ({ event, day, onChoose }) => {
  return (
    <div className="overlay-backdrop">
      <motion.div
        className="modal-card"
        style={{ maxWidth: 600 }}
        initial={{ opacity: 0, scale: 0.93, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 26 }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src="/assets/phil-duo-portrait.jpg"
              alt="Phil and Maria"
              style={{
                width: 48,
                height: 48,
                borderRadius: 10,
                objectFit: 'cover',
                border: '2px solid #F4A226',
              }}
            />
            <div>
              <div style={{ fontSize: 11, color: '#F4A226', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} color="#F4A226" />
                DAY {day} • 10:30 AM OPENING BRIEFING
              </div>
              <h3 style={{ margin: 0, fontSize: 18 }}>{event.title}</h3>
            </div>
          </div>
        </div>

        <div className="modal-body">
          <p style={{ fontSize: 14, lineHeight: 1.6, color: '#E2E8F0', marginTop: 0 }}>
            {event.description}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
            {event.choices.map((ch, idx) => (
              <button
                key={idx}
                type="button"
                className={idx === 0 ? 'btn btn-primary' : 'btn btn-ghost'}
                style={{ justifyContent: 'flex-start', padding: '12px 14px', fontSize: 13 }}
                onClick={() => onChoose(idx)}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
