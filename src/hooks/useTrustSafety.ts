import { trackEvent } from '@/lib/monitoring';
/**
 * TanStack Query hooks for trust & safety:
 * report event, block/unblock user, get blocked users, delete account.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventKeys } from '@/hooks/useEvents';

import {
  blockUser,
  deleteAccount,
  getBlockedUsers,
  reportEvent,
  unblockUser,
  type ReportReason,
} from '@/lib/api';

// ─── Query key factory ────────────────────────────────────────────────────────

export const trustKeys = {
  all: ['trust'] as const,
  blockedUsers: () => ['trust', 'blocked'] as const,
};

// ─── useBlockedUsers ──────────────────────────────────────────────────────────

export function useBlockedUsers() {
  return useQuery({
    queryKey: trustKeys.blockedUsers(),
    queryFn: getBlockedUsers,
    staleTime: 60_000,
  });
}

// ─── useReportEvent ───────────────────────────────────────────────────────────

export function useReportEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      reason,
      details,
    }: {
      eventId: string;
      reason: ReportReason;
      details?: string;
    }) => reportEvent(eventId, reason, details),
    onSuccess: () => {
      trackEvent('report_submitted');
      void queryClient.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
}

// ─── useBlockUser ─────────────────────────────────────────────────────────────

export function useBlockUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (blockedId: string) => blockUser(blockedId),
    onSuccess: () => {
      // Refresh blocked list and event feed (blocked host's events vanish)
      void queryClient.invalidateQueries({ queryKey: trustKeys.blockedUsers() });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

// ─── useUnblockUser ───────────────────────────────────────────────────────────

export function useUnblockUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (blockedId: string) => unblockUser(blockedId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: trustKeys.blockedUsers() });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

// ─── useDeleteAccount ─────────────────────────────────────────────────────────

export function useDeleteAccount() {
  return useMutation({
    mutationFn: deleteAccount,
  });
}

