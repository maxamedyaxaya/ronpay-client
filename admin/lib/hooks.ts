'use client';

import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { api } from './api';
import type { DepositStatus, LeaderPeriod, MemberFilter, TierKey, WithdrawalStatus } from './types';

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: api.getDashboard });
export const useBadges = () => useQuery({ queryKey: ['badges'], queryFn: api.getBadges });
export const useMembers = (filter: MemberFilter, q: string, tier: TierKey | 'any', page: number) =>
  useQuery({ queryKey: ['members', filter, q, tier, page], queryFn: () => api.listMembers(filter, q, tier, page), placeholderData: (prev) => prev });
export const useMember = (id: string) => useQuery({ queryKey: ['member', id], queryFn: () => api.getMember(id) });
export const useTree = () => useQuery({ queryKey: ['tree'], queryFn: api.getTree });
export const usePackages = () => useQuery({ queryKey: ['packages'], queryFn: api.listPackages });
export const usePurchases = (q: string) => useQuery({ queryKey: ['purchases', q], queryFn: () => api.listPurchases(q), placeholderData: (prev) => prev });
export const useRewards = () => useQuery({ queryKey: ['rewards'], queryFn: api.listRewards });
export const useDeposits = (status: DepositStatus | 'ALL') => useQuery({ queryKey: ['deposits', status], queryFn: () => api.listDeposits(status) });
export const useMethods = () => useQuery({ queryKey: ['methods'], queryFn: api.listMethods });
export const useWithdrawMethods = () => useQuery({ queryKey: ['withdrawMethods'], queryFn: api.listWithdrawMethods });
export const useWithdrawals = (status: WithdrawalStatus) => useQuery({ queryKey: ['withdrawals', status], queryFn: () => api.listWithdrawals(status) });
export const useSettings = () => useQuery({ queryKey: ['settings'], queryFn: api.getSettings });
export const useRewardStats = () => useQuery({ queryKey: ['rewardStats'], queryFn: api.getRewardStats });
export const useLeaderboard = (p: LeaderPeriod) => useQuery({ queryKey: ['leaderboard', p], queryFn: () => api.getLeaderboard(p) });
export const useSent = () => useQuery({ queryKey: ['sent'], queryFn: api.listSent });
export const usePosters = () => useQuery({ queryKey: ['posters'], queryFn: api.listPosters });
export const useAudit = (q: string) => useQuery({ queryKey: ['audit', q], queryFn: () => api.listAudit(q), placeholderData: (prev) => prev });

/**
 * Any admin action. After it succeeds, everything is reloaded: one action can change
 * balances, badges, the dashboard and the audit log at once.
 */
export function useAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>, also: QueryKey[] = []) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: A) => fn(...args),
    onSuccess: () => {
      void qc.invalidateQueries();
      also.forEach((k) => void qc.invalidateQueries({ queryKey: k }));
    },
  });
}
