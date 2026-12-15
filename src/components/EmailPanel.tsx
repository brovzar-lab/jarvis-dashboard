import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Email } from '../services/integrations';
import { useEmail } from '../hooks/useEmail';
import { useEmailTriage } from '../hooks/useEmailTriage';

const BTN_BASE: React.CSSProperties = {
  fontSize: '0.48rem',
  padding: '3px 7px',
  borderRadius: 2,
  background: 'transparent',
  letterSpacing: '0.08em',
  cursor: 'pointer',
  lineHeight: 1.6,
  flexShrink: 0,
};

function EmailRow({
  email,
  index,
  expanded,
  onToggle,
  onAction,
  onIgnore,
}: {
  email: Email;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  onAction?: (q: string) => void;
  onIgnore: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04 }}
      onClick={onToggle}
      className="rounded"
      style={{
        borderBottom: '1px solid rgba(0,212,255,0.08)',
        cursor: 'pointer',
        background: expanded ? 'rgba(0,212,255,0.04)' : 'transparent',
        borderLeft: expanded ? '2px solid rgba(0,212,255,0.3)' : '2px solid transparent',
        paddingLeft: expanded ? 6 : 3,
        transition: 'background 0.2s, border-color 0.2s',
        padding: `7px 3px 7px ${expanded ? 6 : 3}px`,
      }}
    >
      <div className="flex items-center gap-1.5 mb-0.5">
        {email.unread && (
          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: email.priority === 'high' ? '#fbbf24' : '#00d4ff' }} />
        )}
        <span
          className="text-xs font-medium truncate flex-1 min-w-0"
          style={{ color: email.unread ? (email.priority === 'high' ? '#fbbf24' : '#d0eeff') : '#7ecfff', fontWeight: email.unread ? 600 : 400 }}
        >
          {email.from}
        </span>
        <span className="text-xs flex-shrink-0" style={{ color: '#5098b8', fontSize: '0.58rem' }}>{email.time}</span>
        {email.link && (
          <button
            onClick={e => { e.stopPropagation(); window.open(email.link!, '_blank', 'noopener,noreferrer'); }}
            title="Open in Gmail"
            className="flex-shrink-0 opacity-40 hover:opacity-100 transition-opacity"
            style={{ color: '#00d4ff', border: '1px solid rgba(0,212,255,0.25)', fontSize: '6px', padding: '1px 4px', borderRadius: 2, background: 'transparent', lineHeight: 1.4 }}
          >
            ↗
          </button>
        )}
        <span style={{ color: '#2a5f80', fontSize: '0.5rem', flexShrink: 0 }}>{expanded ? '▲' : '▼'}</span>
      </div>
      <div
        className="text-xs mb-0.5"
        style={{
          color: email.unread ? '#c0e8ff' : '#7a9ab0',
          paddingLeft: email.unread ? '1rem' : 0,
          fontWeight: email.unread ? 500 : 400,
          overflow: 'hidden',
          textOverflow: expanded ? 'clip' : 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {email.subject}
      </div>
      <div
        className="text-xs"
        style={{
          color: '#5098b8',
          fontSize: '0.6rem',
          paddingLeft: email.unread ? '1rem' : 0,
          ...(expanded
            ? { whiteSpace: 'normal', wordBreak: 'break-word', maxHeight: 80, overflowY: 'auto', lineHeight: 1.5 }
            : { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
        }}
      >
        {email.preview}
      </div>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2" style={{ borderTop: '1px solid rgba(0,212,255,0.1)' }} onClick={e => e.stopPropagation()}>
              {email.link && (
                <button style={{ ...BTN_BASE, color: '#00d4ff', border: '1px solid rgba(0,212,255,0.3)' }} onClick={() => window.open(email.link!, '_blank', 'noopener,noreferrer')}>
                  OPEN IN GMAIL
                </button>
              )}
              {onAction && (
                <>
                  <button
                    style={{ ...BTN_BASE, color: '#7ecfff', border: '1px solid rgba(0,212,255,0.3)' }}
                    onClick={() => onAction(`Summarize this email and tell me what I need to do: From: ${email.from} | Subject: ${email.subject} | ${email.preview}`)}
                  >AI BRIEF</button>
                  <button
                    style={{ ...BTN_BASE, color: '#a855f7', border: '1px solid rgba(168,85,247,0.35)' }}
                    onClick={() => onAction(`Draft a professional reply to this email from Billy. Output the draft in the OUTPUT PAD. From: ${email.from} | Subject: ${email.subject} | Preview: "${email.preview}"`)}
                  >DRAFT REPLY</button>
                  <button
                    style={{ ...BTN_BASE, color: '#00ff88', border: '1px solid rgba(0,255,136,0.3)' }}
                    onClick={() => onAction(`Add to my to-do list: Reply to ${email.from} about '${email.subject}'`)}
                  >+ TODO</button>
                </>
              )}
              <button style={{ ...BTN_BASE, color: '#ff7a7a', border: '1px solid rgba(255,122,122,0.3)' }} onClick={onIgnore}>IGNORE</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

interface Props {
  onAction?: (query: string) => void;
}

const URGENCY_COLOR: Record<string, string> = { HIGH: '#ff4444', MED: '#ff8800', LOW: '#2a5f80' };

export function EmailPanel({ onAction }: Props) {
  const { data: emails = [], isLoading: loading } = useEmail();
  const { data: triage } = useEmailTriage();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [ignored, setIgnored] = useState<Set<string>>(new Set());

  const visible = emails.filter(e => !ignored.has(e.id));
  const unreadCount = visible.filter(e => e.unread).length;
  const top3 = triage?.top3 ?? [];

  const toggle = (id: string) => setExpandedId(prev => (prev === id ? null : id));
  const ignore = (id: string) => { setIgnored(prev => new Set([...prev, id])); if (expandedId === id) setExpandedId(null); };

  return (
    <div className="panel-border corner-decoration rounded p-4 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div>
          <span className="text-xs tracking-widest text-jarvis">INBOX</span>
          <div className="text-xs mt-0.5" style={{ color: '#2a5f80', fontSize: '0.48rem', letterSpacing: '0.12em' }}>
            CLICK TO EXPAND · AI TRIAGE ACTIVE
          </div>
        </div>
        {unreadCount > 0 && (
          <span
            className="text-xs tracking-widest px-1.5 py-0.5"
            style={{ color: '#fbbf24', background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.25)', borderRadius: 2 }}
          >
            {unreadCount} UNREAD
          </span>
        )}
      </div>
      <div className="glow-line mb-2" />

      {/* AI Triage strip */}
      {top3.length > 0 && (
        <div className="mb-3 rounded" style={{ background: 'rgba(251,191,36,0.04)', border: '1px solid rgba(251,191,36,0.15)', padding: '7px 8px' }}>
          <div className="tracking-widest mb-1.5 flex items-center gap-1.5" style={{ color: '#fbbf24', fontSize: '0.42rem' }}>
            <span style={{ opacity: 0.7 }}>⚡</span>
            <span>NEEDS YOUR ATTENTION</span>
          </div>
          {top3.map(item => (
            <div
              key={item.id}
              className="flex items-start gap-2 py-1 cursor-pointer hover:opacity-80 transition-opacity"
              onClick={() => onAction?.(`Summarize this email and tell me exactly what I need to do: From: ${item.from} | Subject: ${item.subject} | "${item.snippet}"`)}
            >
              <span style={{ color: URGENCY_COLOR[item.urgency] ?? '#ff8800', fontSize: '0.5rem', flexShrink: 0, marginTop: 1 }}>▸</span>
              <div className="flex-1 min-w-0">
                <div className="text-xs truncate" style={{ color: '#fbbf24', fontSize: '0.65rem', fontWeight: 500 }}>{item.action_label}</div>
                <div className="text-xs truncate" style={{ color: '#7a6020', fontSize: '0.55rem' }}>{item.from} · {item.subject}</div>
              </div>
              {item.needs_reply && onAction && (
                <button
                  onClick={e => { e.stopPropagation(); onAction(`Help me draft a reply to this email. From: ${item.from} | Subject: ${item.subject} | Preview: "${item.snippet}"`); }}
                  style={{ ...BTN_BASE, color: '#fbbf24', border: '1px solid rgba(251,191,36,0.4)' }}
                >
                  REPLY
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Email list */}
      <div className="flex-1 overflow-y-auto space-y-0.5">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <motion.span className="text-xs tracking-widest" style={{ color: '#5098b8' }} animate={{ opacity: [0.3, 0.8, 0.3] }} transition={{ duration: 1.5, repeat: Infinity }}>
              SYNCING...
            </motion.span>
          </div>
        ) : visible.length === 0 ? (
          <div className="flex items-center justify-center h-24">
            <span className="text-xs tracking-widest" style={{ color: '#2a5f80' }}>INBOX CLEAR</span>
          </div>
        ) : (
          visible.map((email, i) => (
            <EmailRow
              key={email.id}
              email={email}
              index={i}
              expanded={expandedId === email.id}
              onToggle={() => toggle(email.id)}
              onAction={onAction}
              onIgnore={() => ignore(email.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}
