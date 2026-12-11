import { useQuery } from '@tanstack/react-query';

export interface TriageItem {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  unread: boolean;
  action_label: string;
  urgency: 'HIGH' | 'MED' | 'LOW';
  needs_reply: boolean;
}

interface TriageResult {
  top3: TriageItem[];
  updatedAt: string;
}

async function fetchTriage(): Promise<TriageResult> {
  const res = await fetch('/api/email/triage');
  if (res.ok && res.status !== 204) return res.json();
  return { top3: [], updatedAt: new Date().toISOString() };
}

export function useEmailTriage() {
  return useQuery({
    queryKey: ['email-triage'],
    queryFn: fetchTriage,
    refetchInterval: 15 * 60 * 1000,
    staleTime: 10 * 60 * 1000,
  });
}
