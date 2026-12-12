import React from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Clock,
  ExternalLink,
  Flame,
  HeartHandshake,
  Infinity as InfinityIcon,
  MapPin,
  Phone,
  Play,
  Sparkles,
  Trophy,
  Wrench,
} from 'lucide-react';
import { BRANDING } from '../engine/configLoader';
import { hasSavedGame } from '../engine/SaveManager';
import { GameMode } from '../engine/types';

interface TitleScreenProps {
  onStartNew: (mode: GameMode) => void;
  onContinue: (mode: GameMode) => void;
  onOpenSettings: () => void;
}

const MODES: Array<{
  id: GameMode;
  title: string;
  badge: string;
  description: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'career',
    title: 'Career Mode',
    badge: 'RECOMMENDED',
    description:
      'Start on 19th Street with basic equipment and grow Phil’s Cheesesteaks & More into Bakersfield’s cheesesteak empire.',
    icon: <Trophy size={18} color="#F4A226" />,
  },
  {
    id: 'lunch_rush',
    title: 'Lunch Rush (10:30–3:00)',
    badge: 'FAST BLITZ',
    description:
      'A high-tempo rush with upgraded kitchen gear—serve as many hungry Downtown workers as possible before sell-out!',
    icon: <Flame size={18} color="#EF4444" />,
  },
  {
    id: 'phil_mode',
    title: 'Phil Mode (Husband & Wife)',
    badge: 'SIGNATURE',
    description:
      'Run the entire shop with just you and co-owner Maria! Zero outside payroll—pure hustle, teamwork, and heart.',
    icon: <HeartHandshake size={18} color="#34D399" />,
  },
  {
    id: 'hundred_challenge',
    title: 'The $100 Challenge',
    badge: 'HARDCORE',
    description:
      'Start the shift with only $100 in working capital and tight stock. Watch food cost and turn a net profit!',
    icon: <Award size={18} color="#FBBF24" />,
  },
  {
    id: 'endless',
    title: 'Endless Hustle',
    badge: 'SURVIVAL',
    description:
      'Continuous day-after-day demand scaling to test your kitchen layout, crew, and Beat-Real-Phil records.',
    icon: <InfinityIcon size={18} color="#38BDF8" />,
  },
  {
    id: 'sandbox',
    title: 'Sandbox Mode',
    badge: 'FREE PLAY',
    description:
      'Unlimited cash, unlocked stages, and stress-free experimentation with Phil’s full menu and top-tier equipment.',
    icon: <Wrench size={18} color="#A78BFA" />,
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartNew,
  onContinue,
  onOpenSettings,
}) => {
  return (
    <div className="title-screen">
      <div className="title-container">
        <motion.div
          className="hero-banner"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          style={{
            position: 'relative',
            overflow: 'hidden',
            backgroundImage: `linear-gradient(105deg, rgba(16,12,14,0.94) 0%, rgba(28,16,18,0.84) 55%, rgba(14,18,24,0.92) 100%), url('/assets/hero-philly.jpg')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <div style={{ maxWidth: 620, position: 'relative', zIndex: 2 }}>
            <div className="philly-street-pill" style={{ marginBottom: 12 }}>
              <Sparkles size={13} color="#F4A226" />
              BROAD ST × 19TH ST • {BRANDING.studio.toUpperCase()}
            </div>
            <h1
              className="font-display"
              style={{
                fontSize: 58,
                margin: 0,
                lineHeight: 0.92,
                color: '#FAF3E0',
                textShadow: '0 4px 18px rgba(0,0,0,0.65)',
              }}
            >
              THE PHILLY HUSTLE
            </h1>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#F4A226', marginTop: 6 }}>
              {BRANDING.subtitle}
            </div>
            <p style={{ fontSize: 13, color: '#E2E8F0', lineHeight: 1.55, marginTop: 10 }}>
              {BRANDING.restaurant.storySummary}
            </p>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <img
                  src="/assets/phil-duo-portrait.jpg"
                  alt="Phil and Maria"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '2px solid #F4A226',
                  }}
                />
                <img
                  src="/assets/philly-whiz-meal.jpg"
                  alt="Authentic Philly Cheesesteak Whiz"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    objectFit: 'cover',
                    border: '2px solid #9E2A2B',
                  }}
                />
              </div>
              <span style={{ fontSize: 11, color: '#FDE68A', fontWeight: 700 }}>
                Authentic Menu • Real Cheez Whiz • Bakersfield 19th St Hustle
              </span>
            </div>
          </div>

          <div
            className="info-box"
            style={{
              minWidth: 260,
              flex: '1 1 260px',
              maxWidth: 340,
              borderColor: '#F4A226',
              background: 'rgba(13, 17, 23, 0.88)',
              backdropFilter: 'blur(8px)',
              position: 'relative',
              zIndex: 2,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: 13, color: '#F4A226', marginBottom: 8 }}>
              REAL BAKERSFIELD SPOT
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: '#E2E8F0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={14} color="#F4A226" />
                <span>{BRANDING.restaurant.address}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} color="#F4A226" />
                <span>Mon–Fri 10:30–3:00 • Sat 10:30–2:00</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Phone size={14} color="#F4A226" />
                <span>{BRANDING.restaurant.phone}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <a
                href={BRANDING.restaurant.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-brick btn-sm"
                style={{ textDecoration: 'none' }}
              >
                Order Real Food / Menu <ExternalLink size={12} />
              </a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenSettings}>
                Audio &amp; Controls
              </button>
            </div>
          </div>
        </motion.div>

        {/* Game Modes */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <h2 className="font-display" style={{ fontSize: 27, margin: 0, color: '#FAF3E0' }}>
              SELECT YOUR SHIFT MODE
            </h2>
            <span style={{ fontSize: 12, color: '#94A3B8' }}>
              Beat Real Phil Benchmark:{' '}
              <strong style={{ color: '#F4A226' }}>${BRANDING.realPhilBenchmark.bestDayProfit} Net Profit / Day</strong>
            </span>
          </div>

          <div className="grid-3">
            {MODES.map((m, idx) => {
              const saved = hasSavedGame(m.id);
              return (
                <motion.div
                  key={m.id}
                  className="mode-card"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.05 * idx }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 15 }}>
                        {m.icon}
                        {m.title}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          background: 'rgba(244,162,38,0.16)',
                          color: '#F4A226',
                          padding: '2px 7px',
                          borderRadius: 999,
                        }}
                      >
                        {m.badge}
                      </span>
                    </div>
                    <p style={{ fontSize: 12, color: '#94A3B8', margin: 0, lineHeight: 1.45 }}>
                      {m.description}
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {saved && (
                      <button
                        type="button"
                        className="btn btn-emerald"
                        style={{ flex: 1 }}
                        onClick={() => onContinue(m.id)}
                      >
                        <Play size={14} /> Continue
                      </button>
                    )}
                    <button
                      type="button"
                      className={saved ? 'btn btn-ghost' : 'btn btn-primary'}
                      style={{ flex: 1 }}
                      onClick={() => onStartNew(m.id)}
                    >
                      {saved ? 'New Shift' : 'Start Shift'}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* 30-second Quick Guide */}
        <div className="info-box" style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 200px' }}>
            <strong style={{ color: '#F4A226', fontSize: 12 }}>1. TAKE ORDERS</strong>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#CBD5E1' }}>
              Click the glowing <strong>Register</strong> when customers line up to print Kitchen Tickets.
            </p>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <strong style={{ color: '#F4A226', fontSize: 12 }}>2. SEAR, WHIZ &amp; FRY</strong>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#CBD5E1' }}>
              Start items from a Ticket or Grill/Fryer. Add <strong>White American</strong> or <strong>Philly Whiz</strong> when ready—don’t burn it!
            </p>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <strong style={{ color: '#F4A226', fontSize: 12 }}>3. SERVE &amp; REINVEST</strong>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#CBD5E1' }}>
              Serve completed trays, bus dirty tables, review real P&amp;L profits, and upgrade your 19th St shop!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
