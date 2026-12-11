import { useQuery } from '@tanstack/react-query';

export interface IntelBullet {
  source: string;
  headline: string;
  relevance: string;
}

interface IntelResult {
  bullets: IntelBullet[];
  updatedAt: string;
}

async function fetchIntel(): Promise<IntelResult | null> {
  const res = await fetch('/api/intel');
  if (res.ok && res.status !== 204) return res.json();
  return null;
}

export function useIntel() {
  return useQuery({
    queryKey: ['intel'],
    queryFn: fetchIntel,
    refetchInterval: 4 * 60 * 60 * 1000,
    staleTime: 3 * 60 * 60 * 1000,
  });
}
