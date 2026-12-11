import { motion } from 'framer-motion';
import type { Issue } from '../types';
import type { CalendarEvent } from '../services/integrations';
import type { TriageItem } from '../hooks/useEmailTriage';
import { useCardAction } from '../hooks/useCardAction';
import { getCompanyId } from '../services/paperclip';

type ItemKind = 'email' | 'meeting' | 'decision' | 'followup';

interface DayItem {
  id: string;
  kind: ItemKind;
  label: string;
  sub?: string;
  urgency?: 'HIGH' | 'MED' | 'LOW';
  issueId?: string;
  companyId?: string;
}

const KIND_COLORS: Record<ItemKind, { accent: string; bg: string; tag: string }> = {
  email:    { accent: '#fbbf24', bg: 'rgba(251,191,36,0.05)',  tag: 'EMAIL'    },
  meeting:  { accent: '#00d4ff', bg: 'rgba(0,212,255,0.05)',   tag: 'MEETING'  },
  decision: { accent: '#ff8800', bg: 'rgba(255,136,0,0.05)',   tag: 'DECIDE'   },
  followup: { accent: '#a855f7', bg: 'rgba(168,85,247,0.05)',  tag: 'FOLLOW-UP' },
};

const URGENCY_DOT: Record<string, string> = {
  HIGH: '#ff4444',
  MED:  '#ff8800',
  LOW:  '#2a5f80',
};

function DayItemRow({ item, index, onComplete }: {
  item: DayItem;
  index: number;
  onComplete?: () => void;
}) {
  const style = KIND_COLORS[item.kind];
  const { execute, isPending, didSucceed } = useCardAction(item.issueId ?? '', item.companyId ?? getCompanyId(), onComplete ?? (() => {}));

  return (
    <motion.div
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.055 }}
      className="flex items-start gap-2.5 py-2"
      style={{ borderBottom: '1px solid rgba(0,212,255,0.05)', background: style.bg, borderRadius: 2, padding: '7px 4px' }}
    >
      {item.urgency && (
        <div
          className="w-1 rounded-full flex-shrink-0 mt-1"
          style={{ height: 20, background: URGENCY_DOT[item.urgency] ?? '#2a5f80' }}
        />
      )}
      <span
        className="tracking-widest flex-shrink-0 px-1 py-0.5 mt-0.5"
        style={{ color: style.accent, border: `1px solid ${style.accent}40`, borderRadius: 2, fontSize: '0.42rem', background: `${style.accent}10` }}
      >
        {style.tag}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-xs leading-snug" style={{ color: '#7ecfff', fontSize: '0.72rem' }}>
          {item.label}
        </div>
        {item.sub && (
          <div className="text-xs mt-0.5" style={{ color: '#1a4060', fontSize: '0.58rem' }}>
            {item.sub}
          </div>
        )}
      </div>
      {item.issueId && (
        <button
          onClick={() => execute('patch_issue', { status: 'done' })}
          disabled={isPending}
          title="Mark done"
          className="flex-shrink-0 flex items-center justify-center w-5 h-5 rounded opacity-20 hover:opacity-80 transition-opacity mt-0.5"
          style={{
            border: `1px solid ${didSucceed ? 'rgba(0,255,136,0.5)' : 'rgba(0,212,255,0.25)'}`,
            color: didSucceed ? '#00ff88' : '#00d4ff',
            fontSize: '9px',
          }}
        >
          ✓
        </button>
      )}
    </motion.div>
  );
}

interface Props {
  triageItems: TriageItem[];
  calendarEvents: CalendarEvent[];
  waitingOnMe: Issue[];
  followUps: Array<{ id: string; text: string }>;
  onRefresh: () => void;
}

export function BillysDayPanel({ triageItems, calendarEvents, waitingOnMe, followUps, onRefresh }: Props) {
  const items: DayItem[] = [];

  // Email triage items — things needing Billy's reply/action
  for (const t of triageItems) {
    items.push({
      id: `email-${t.id}`,
      kind: 'email',
      label: t.action_label,
      sub: `${t.from} · ${t.subject}`,
      urgency: t.urgency,
    });
  }

  // Calendar: upcoming meetings — prep tasks
  const upcoming = calendarEvents.filter(e => !e.past);
  for (const ev of upcoming.slice(0, 3)) {
    items.push({
      id: `cal-${ev.id}`,
      kind: 'meeting',
      label: ev.title.replace(/^BR\s*[-–·]\s*/i, '').trim() || ev.title,
      sub: `${ev.time}${ev.duration ? ' · ' + ev.duration : ''}${ev.attendees ? ' · ' + ev.attendees + ' attendees' : ''}`,
    });
  }

  // Paperclip: only issues actually waiting on Billy's decision
  for (const issue of waitingOnMe.slice(0, 5)) {
    items.push({
      id: `issue-${issue.id}`,
      kind: 'decision',
      label: issue.title,
      sub: `${issue.identifier} · ${issue.status === 'in_review' ? 'AWAITING YOUR REVIEW' : 'NEEDS YOUR CALL'}`,
      issueId: issue.id,
      companyId: issue.companyId,
    });
  }

  // Follow-up commitments
  for (const f of followUps) {
    items.push({
      id: `followup-${f.id}`,
      kind: 'followup',
      label: f.text,
    });
  }

  return (
    <div className="panel-border corner-decoration rounded p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs tracking-widest text-jarvis">BILLY'S DAY</span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-jarvis-dim">{items.length} ITEMS</span>
          <button
            onClick={onRefresh}
            title="Refresh"
            className="opacity-30 hover:opacity-80 transition-opacity"
            style={{ color: '#00d4ff', fontSize: '0.6rem', background: 'transparent', border: 'none', cursor: 'pointer' }}
          >
            ↻
          </button>
        </div>
      </div>
      <div className="glow-line" />
      <div className="flex-1 overflow-y-auto space-y-1 mt-2">
        {items.length === 0 && (
          <div className="text-xs text-jarvis-dim text-center py-4">ALL CLEAR</div>
        )}
        {items.map((item, i) => (
          <DayItemRow key={item.id} item={item} index={i} onComplete={onRefresh} />
        ))}
      </div>
    </div>
  );
}
