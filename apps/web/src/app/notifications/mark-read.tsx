'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

export function MarkRead({ ids }: { ids: string[] }) {
  const key = ids.join(',');
  useEffect(() => {
    if (key) void createClient().from('notifications').update({ read_at: new Date().toISOString() }).in('id', key.split(',')).then();
  }, [key]);
  return null;
}
