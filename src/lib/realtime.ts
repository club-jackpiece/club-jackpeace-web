import { useEffect, useRef } from 'react';
import { isSupabaseConfigured, supabase } from './supabase';
import { DEMO_STORAGE_KEY } from './demoStore';

export const DEMO_CHANGE_EVENT = 'jp-demo-change';

/**
 * Supabase Realtime 구독 훅.
 * - 실제 모드: public 스키마의 지정한 표에 INSERT/UPDATE/DELETE 가 생기면 onChange 호출 (RLS가 적용된 행만 전달됨)
 * - 미리보기 모드: demoStore 가 바뀔 때마다 발생하는 이벤트를 듣고 onChange 호출 (탭 간 동기화 포함)
 */
export function useRealtime(tables: string[], onChange: () => void) {
  const callbackRef = useRef(onChange);
  callbackRef.current = onChange;

  const key = tables.join(',');

  useEffect(() => {
    const tableList = key.split(',').filter(Boolean);
    const client = supabase;
    if (!isSupabaseConfigured || !client) {
      const onDemoChange = (e: Event) => {
        const detail = (e as CustomEvent<string[] | undefined>).detail;
        if (!Array.isArray(detail) || detail.some((t) => tableList.includes(t))) {
          callbackRef.current();
        }
      };
      const onStorage = (e: StorageEvent) => {
        if (e.key === DEMO_STORAGE_KEY) callbackRef.current();
      };
      window.addEventListener(DEMO_CHANGE_EVENT, onDemoChange);
      window.addEventListener('storage', onStorage);
      return () => {
        window.removeEventListener(DEMO_CHANGE_EVENT, onDemoChange);
        window.removeEventListener('storage', onStorage);
      };
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const trigger = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => callbackRef.current(), 200);
    };

    const channel = client.channel(`jp-rt-${key}-${Math.random().toString(36).slice(2, 8)}`);
    for (const table of tableList) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, trigger);
    }
    channel.subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      void client.removeChannel(channel);
    };
  }, [key]);
}
