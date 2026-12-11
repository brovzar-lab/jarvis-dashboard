import { useEffect, useRef, useState, useCallback } from 'react';
import type { DashboardData } from '../types';
import { stopSpeaking } from '../services/tts';

const BRIEFING_DATE_KEY = 'jarvis_last_briefing_date';

export function useProactiveBriefing(
  dashboardData: DashboardData | undefined,
  _hasExistingHistory: boolean,
  enabled: boolean,
  onBriefing: () => Promise<void>,
): { isBriefing: boolean; skipBriefing: () => void } {
  const calledRef = useRef(false);
  const briefingDateRef = useRef(new Date().toLocaleDateString('sv'));
  const onBriefingRef = useRef(onBriefing);
  // eslint-disable-next-line react-hooks/refs
  onBriefingRef.current = onBriefing;
  const [isBriefing, setIsBriefing] = useState(false);

  const skipBriefing = useCallback(() => {
    stopSpeaking();
    setIsBriefing(false);
  }, []);

  // Detect day change while the tab is open — reset calledRef so a fresh briefing fires
  useEffect(() => {
    const interval = setInterval(() => {
      const todayStr = new Date().toLocaleDateString('sv');
      if (todayStr !== briefingDateRef.current) {
        briefingDateRef.current = todayStr;
        calledRef.current = false;
      }
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (calledRef.current) return;
    if (!dashboardData) return;

    const todayStr = new Date().toLocaleDateString('sv');

    // Already briefed today (e.g. page reload) — skip but mark as called
    const lastBriefedDate = localStorage.getItem(BRIEFING_DATE_KEY);
    if (lastBriefedDate === todayStr) {
      calledRef.current = true;
      return;
    }

    calledRef.current = true;
    localStorage.setItem(BRIEFING_DATE_KEY, todayStr);

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsBriefing(true);
    onBriefingRef.current().finally(() => setIsBriefing(false));
  }, [dashboardData, enabled]);

  return { isBriefing, skipBriefing };
}
