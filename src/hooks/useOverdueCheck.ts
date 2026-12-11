import { useEffect, useRef } from 'react';
import { useHolds } from './useHolds';
import { useAuth } from './useAuth';
import { useNotifications } from './useNotifications';
import { shouldBeOverdue } from '@/lib/utils';
import { differenceInDays } from 'date-fns';

export function useOverdueCheck() {
  const { holds, loading, updateStatus } = useHolds();
  const { isLocked, encryptionKey } = useAuth();
  const { addNotification } = useNotifications();

  // Track notified holds in a ref to avoid spamming within the same session
  const notifiedHoldsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (loading || isLocked || !encryptionKey || holds.length === 0) return;

    holds.forEach(hold => {
      if (hold._isTampered) return;
      if (shouldBeOverdue(hold) && !notifiedHoldsRef.current.has(hold.id)) {
        notifiedHoldsRef.current.add(hold.id);

        const daysOverdue = differenceInDays(new Date(), new Date(hold.startDate)) - hold.expectedResolutionDays;

        addNotification({
          type: 'warning',
          title: 'Action Required: Overdue Hold',
          message: `"${hold.title}" is ${daysOverdue} days overdue. Consider sending a follow-up.`,
          duration: 8000
        });

        if (hold.status === 'pending') {
          updateStatus(hold.id, 'overdue').catch((err) => {
            console.error('Failed to auto-transition hold to overdue:', err);
          });
        }
      }
    });
  }, [holds, loading, isLocked, encryptionKey, addNotification, updateStatus]);
}
