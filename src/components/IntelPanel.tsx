import { motion } from 'framer-motion';
import { useIntel } from '../hooks/useIntel';
import type { IntelBullet } from '../hooks/useIntel';

const SOURCE_COLORS: Record<string, string> = {
  Deadline: '#f97316',
  Variety: '#a855f7',
  'The Hollywood Reporter': '#0ea5e9',
};

function getSourceColor(source: string): string {
  return SOURCE_COLORS[source] ?? '#00d4ff';
}

function BulletItem({ bullet, index }: { bullet: IntelBullet; index: number }) {
  const color = getSourceColor(bullet.source);
  return (
    <motion.div
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.07 }}
      className="py-2"
      style={{ borderBottom: '1px solid rgba(0,212,255,0.05)' }}
    >
      <div className="flex items-center gap-1.5 mb-0.5">
        <span
          className="tracking-widest px-1 py-0.5 flex-shrink-0"
          style={{ color, background: `${color}18`, border: `1px solid ${color}40`, borderRadius: 2, fontSize: '0.42rem' }}
        >
          {bullet.source.toUpperCase()}
        </span>
      </div>
      <div className="text-xs leading-snug" style={{ color: '#5a9fbf', fontSize: '0.72rem', lineHeight: 1.4 }}>
        {bullet.headline}
      </div>
      {bullet.relevance && (
        <div className="text-xs mt-0.5" style={{ color: '#1a4060', fontSize: '0.58rem', fontStyle: 'italic' }}>
          {bullet.relevance}
        </div>
      )}
    </motion.div>
  );
}

export function IntelPanel() {
  const { data, isLoading } = useIntel();

  return (
    <div className="panel-border corner-decoration rounded p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs tracking-widest text-jarvis">MORNING INTEL</span>
        {data?.updatedAt && (
          <span className="text-xs text-jarvis-dim" style={{ fontSize: '0.5rem' }}>
            {new Date(data.updatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>
      <div className="glow-line" />
      <div className="flex-1 overflow-y-auto mt-2">
        {isLoading ? (
          <motion.div
            className="text-xs tracking-widest text-center py-6"
            style={{ color: '#1a4060' }}
            animate={{ opacity: [0.3, 0.8, 0.3] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          >
            SCANNING FEEDS...
          </motion.div>
        ) : !data || data.bullets.length === 0 ? (
          <div className="text-xs text-jarvis-dim text-center py-4" style={{ fontSize: '0.6rem' }}>
            INTEL FEEDS OFFLINE
          </div>
        ) : (
          data.bullets.map((bullet, i) => (
            <BulletItem key={i} bullet={bullet} index={i} />
          ))
        )}
      </div>
    </div>
  );
}
