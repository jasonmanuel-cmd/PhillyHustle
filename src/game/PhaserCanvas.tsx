import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { SimulationEngine } from '../engine/SimulationEngine';
import { StationId } from '../engine/types';
import { RestaurantScene } from './RestaurantScene';

interface PhaserCanvasProps {
  engine: SimulationEngine;
  reducedMotion: boolean;
  onSelectStation: (station: StationId, detail?: { slotId?: string; tableId?: number }) => void;
  onSyncHud: () => void;
}

export const PhaserCanvas: React.FC<PhaserCanvasProps> = ({
  engine,
  reducedMotion,
  onSelectStation,
  onSyncHud,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reducedMotionRef = useRef(reducedMotion);
  const callbacksRef = useRef({ onSelectStation, onSyncHud });

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    callbacksRef.current = { onSelectStation, onSyncHud };
  }, [onSelectStation, onSyncHud]);

  useEffect(() => {
    if (!containerRef.current) return;

    const scene = new RestaurantScene(engine, {
      onSelectStation: (st, detail) => callbacksRef.current.onSelectStation(st, detail),
      onSyncHud: () => callbacksRef.current.onSyncHud(),
      isReducedMotion: () => reducedMotionRef.current,
    });

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: 1200,
      height: 720,
      backgroundColor: '#12151a',
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [scene],
    });

    return () => {
      game.destroy(true);
    };
  }, [engine]);

  return (
    <div
      ref={containerRef}
      className="phaser-viewport"
      aria-label="Phil's Cheesesteaks & More interactive restaurant floor"
    />
  );
};
