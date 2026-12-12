import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ChefHat, Clock, Send } from 'lucide-react';
import { OrderTicket, ReadyTrayItem } from '../engine/types';
import { getMenuItemById } from '../engine/configLoader';

interface TicketRailProps {
  tickets: OrderTicket[];
  readyTray: ReadyTrayItem[];
  selectedTicketId: string | null;
  onSelectTicket: (ticketId: string) => void;
  onQuickStartItem: (menuItemId: string, ticketId: string) => void;
  onServeTicket: (ticketId: string, allowSubstitute: boolean) => void;
}

export const TicketRail: React.FC<TicketRailProps> = ({
  tickets,
  readyTray,
  selectedTicketId,
  onSelectTicket,
  onQuickStartItem,
  onServeTicket,
}) => {
  const activeTickets = tickets.filter((t) => t.status === 'active' || t.status === 'ready');

  if (activeTickets.length === 0) {
    return (
      <div className="ticket-rail" style={{ alignItems: 'center', color: '#94A3B8', fontSize: 12 }}>
        <ChefHat size={16} color="#F4A226" />
        <span>
          Kitchen rail clear — click the <strong>Register</strong> in the restaurant when customers arrive!
        </span>
      </div>
    );
  }

  return (
    <div className="ticket-rail">
      <AnimatePresence initial={false}>
        {activeTickets.map((ticket) => {
          const patiencePct = Math.max(
            0,
            Math.min(100, Math.round((ticket.patienceLeftSec / ticket.patienceMaxSec) * 100))
          );
          const isReady = ticket.status === 'ready';
          const isSelected = ticket.id === selectedTicketId;

          const canServeSubstitute =
            !isReady &&
            ticket.items.every((entry) => {
              if (entry.fulfilled) return true;
              const targetCfg = getMenuItemById(entry.menuItemId);
              return readyTray.some((r) => {
                const rCfg = getMenuItemById(r.menuItemId);
                return rCfg && targetCfg && rCfg.category === targetCfg.category;
              });
            });

          return (
            <motion.div
              key={ticket.id}
              layout
              initial={{ opacity: 0, y: -14, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85, y: -10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className={`ticket-card ${isReady ? 'ready' : ''} ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectTicket(ticket.id)}
            >
              <div>
                <div className="ticket-header">
                  <span>
                    #{ticket.ticketNumber} • {ticket.tableId ? `T${ticket.tableId}` : 'TAKEOUT'}
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      color: patiencePct < 30 ? '#DC2626' : '#334155',
                    }}
                  >
                    <Clock size={11} /> {Math.ceil(ticket.patienceLeftSec)}s
                  </span>
                </div>
                <div style={{ fontSize: 10, color: '#475569', marginBottom: 4, fontWeight: 700 }}>
                  {ticket.customerName}
                </div>

                <div className="ticket-items">
                  {ticket.items.map((entry) => (
                    <div key={entry.uid} className="ticket-item-row">
                      <span
                        style={{
                          textDecoration: entry.fulfilled ? 'line-through' : 'none',
                          color: entry.fulfilled ? '#059669' : '#0F172A',
                        }}
                      >
                        {entry.fulfilled ? '✓ ' : '• '}
                        {entry.name}
                      </span>
                      {!entry.fulfilled && (
                        <button
                          type="button"
                          className="btn btn-brick btn-sm"
                          style={{ padding: '2px 6px', fontSize: 10 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickStartItem(entry.menuItemId, ticket.id);
                          }}
                        >
                          Cook
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ marginTop: 6, display: 'flex', gap: 4 }}>
                {isReady ? (
                  <button
                    type="button"
                    className="btn btn-emerald btn-sm"
                    style={{ width: '100%' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onServeTicket(ticket.id, false);
                    }}
                  >
                    <CheckCircle2 size={12} /> Serve (${ticket.totalPrice.toFixed(2)})
                  </button>
                ) : canServeSubstitute ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onServeTicket(ticket.id, true);
                    }}
                  >
                    <Send size={11} /> Sub Serve
                  </button>
                ) : null}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
