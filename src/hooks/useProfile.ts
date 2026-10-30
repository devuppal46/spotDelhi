/**
 * TanStack Query hooks for the signed-in user's profile.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getMyDisplayName, updateMyDisplayName } from '@/lib/api';

export const profileKeys = {
  all: ['profile'] as const,
  displayName: (userId: string) => ['profile', 'displayName', userId] as const,
};

export function useDisplayName(userId: string | undefined) {
  return useQuery({
    queryKey: profileKeys.displayName(userId ?? ''),
    queryFn: () => getMyDisplayName(userId as string),
    enabled: !!userId,
  });
}

export function useUpdateDisplayName(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => updateMyDisplayName(userId as string, name),
    onSuccess: (_data, name) => {
      queryClient.setQueryData(profileKeys.displayName(userId ?? ''), name);
      // Host names appear on event cards, so refresh those too.
      void queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
