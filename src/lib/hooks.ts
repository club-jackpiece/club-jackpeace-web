import { useCallback, useEffect, useMemo, useState } from 'react';
import * as api from './api';
import { useRealtime } from './realtime';
import type { FollowCounts, Profile } from '../types';

/** 공개 프로필 목록 + id/handle 조회 맵. profiles 변경을 구독해 자동 갱신합니다. */
export function useProfileMap() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const list = await api.listPublicProfiles();
      setProfiles(list);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useRealtime(['profiles'], reload);

  const byId = useMemo(() => {
    const m: Record<string, Profile> = {};
    for (const p of profiles) m[p.id] = p;
    return m;
  }, [profiles]);

  const byHandle = useMemo(() => {
    const m: Record<string, Profile> = {};
    for (const p of profiles) m[p.handle.toLowerCase()] = p;
    return m;
  }, [profiles]);

  return { profiles, byId, byHandle, reload, error };
}

/**
 * 팔로우 상태 + 팔로워/팔로잉 수.
 * follows 표 변경을 구독해 다른 사람이 팔로우하거나 취소해도 숫자가 실시간으로 갱신됩니다.
 */
export function useFollowState(userId: string | undefined) {
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState<Record<string, FollowCounts>>({});

  const reload = useCallback(async () => {
    try {
      const [countRows, myFollowing] = await Promise.all([
        api.listFollowCounts(),
        userId ? api.listMyFollowing(userId) : Promise.resolve([] as string[]),
      ]);
      const next: Record<string, FollowCounts> = {};
      for (const row of countRows) next[row.profile_id] = row;
      setCounts(next);
      setFollowing(new Set(myFollowing));
    } catch (e) {
      console.error('[follows]', e);
    }
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useRealtime(['follows'], reload);

  const toggle = useCallback(
    async (targetId: string) => {
      if (!userId) return;
      const isFollowing = following.has(targetId);

      // 먼저 화면을 바꾸고(낙관적 갱신), 실패하면 다시 불러와 되돌립니다.
      setFollowing((prev) => {
        const next = new Set(prev);
        if (isFollowing) next.delete(targetId);
        else next.add(targetId);
        return next;
      });
      setCounts((prev) => {
        const cur = prev[targetId] ?? { profile_id: targetId, follower_count: 0, following_count: 0 };
        return {
          ...prev,
          [targetId]: {
            ...cur,
            follower_count: Math.max(0, cur.follower_count + (isFollowing ? -1 : 1)),
          },
        };
      });

      try {
        if (isFollowing) await api.unfollowUser(userId, targetId);
        else await api.followUser(userId, targetId);
      } catch (e) {
        await reload();
        throw e;
      }
    },
    [userId, following, reload]
  );

  return { following, counts, toggle, reload };
}
