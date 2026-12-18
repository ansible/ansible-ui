import { IAutomationDashboardCollectionStatus } from '../types';
import { useEffect, useMemo, useState } from 'react';
import { awxAPI } from '../../../common/api/awx-utils';
import { isRequestError } from '../../../../common/crud/RequestError';
import { useAwxActiveUser } from '../../../common/useAwxActiveUser';
import { mutate } from 'swr';
import { gatewayAPI } from '@ansible/platform-ui/utils/gateway-api-utils';
import { usePlatformActiveUser } from '@ansible/platform-ui/main/PlatformActiveUserProvider';
import { useCollectionStatus } from './useCollectionStatus';

function hasStatusCode(error: unknown, statusCode: number): boolean {
  return isRequestError(error) && error.statusCode === statusCode;
}

const REFRESH_INTERVAL_MS = 10 * 1000;
const UNAVAILABLE_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const DEFAULT_STATUS: IAutomationDashboardCollectionStatus = {
  enabled: null,
  last_sync: null,
  show_dashboard: null,
  show_leaderboard: null,
};

export function useAutomationDashboardCollectionStatus(): {
  collectionStatus: IAutomationDashboardCollectionStatus;
  /** collection_status is loading, or show_dashboard is true and the user's role is not known yet. */
  isLoading: boolean;
  /** Only the collection_status request itself is loading (ignores the pending user role). */
  isRequestLoading: boolean;
  /** Dashboard is enabled for this caller's read scope (or legacy admin/auditor role). */
  canSeeDashboard: boolean;
  canSeeLeaderboard: boolean;
  /** Fetch error when there is no data to fall back on; a 404 (no metrics service) is not an error. */
  error: Error | undefined;
  /** collection_status answered 404, i.e. there is no metrics service. */
  isUnavailable: boolean;
} {
  // The AWX user works in both builds; the Platform user is only set when
  // PlatformActiveUserProvider is mounted (the context defaults to {} in standalone AWX).
  // A mounted provider always supplies its refresh function, so undefined user + refresh
  // function means /me/ is still loading, while no refresh function means no provider.
  const { activeAwxUser, refreshActiveAwxUser } = useAwxActiveUser();
  const { activePlatformUser, refreshActivePlatformUser } = usePlatformActiveUser();
  const isAwxUserPending = !!refreshActiveAwxUser && activeAwxUser === undefined;
  const isPlatformUserPending = !!refreshActivePlatformUser && activePlatformUser === undefined;
  // A 404 means no metrics service (e.g. standalone AWX): poll rarely until it answers again
  const [isUnavailable, setIsUnavailable] = useState(false);
  const {
    data,
    error,
    isLoading: isSwrLoading,
  } = useCollectionStatus({
    // No dedupingInterval override: the global default lets concurrent callers share one request
    refreshInterval: isUnavailable ? UNAVAILABLE_REFRESH_INTERVAL_MS : REFRESH_INTERVAL_MS,
    shouldRetryOnError: !isUnavailable,
  });

  useEffect(() => {
    // 401 = session expired: revalidate both /me/ queries so the login screen shows immediately;
    // the key for the provider that isn't mounted in this build is a no-op
    if (hasStatusCode(error, 401)) {
      void mutate(gatewayAPI`/me/`);
      void mutate(awxAPI`/me/`);
    }
    setIsUnavailable(hasStatusCode(error, 404));
  }, [error]);

  return useMemo(() => {
    // A failed poll keeps the last good data (SWR retains it), so one blip doesn't unmount the
    // dashboard or flip the nav; the error only surfaces when there is no data at all
    const isNotFound = hasStatusCode(error, 404);
    const collectionStatus = isNotFound ? DEFAULT_STATUS : (data ?? DEFAULT_STATUS);
    const { scope } = collectionStatus;
    const hasDashboardReadAccess =
      scope === undefined
        ? !!(
            activeAwxUser?.is_superuser ||
            activeAwxUser?.is_system_auditor ||
            activePlatformUser?.is_superuser ||
            activePlatformUser?.is_platform_auditor
          )
        : scope === 'global' || scope === 'organization';
    const canSeeDashboard = !!collectionStatus.show_dashboard && hasDashboardReadAccess;
    const canSeeLeaderboard = !!collectionStatus.show_leaderboard;
    // Without a scope (older metrics-service), access depends on the role: if collection_status
    // answers before /me/, superusers/auditors would briefly get the leaderboards-only page and
    // nav, so wait until either user grants access (the other can't revoke it). With a scope,
    // access does not depend on the role but the page's actions do (saving reports, cost
    // settings), so a visible dashboard waits for both users instead of flashing them as denied.
    const isRolePending =
      !!collectionStatus.show_dashboard &&
      (scope === undefined ? !canSeeDashboard : canSeeDashboard) &&
      (isAwxUserPending || isPlatformUserPending);
    return {
      collectionStatus,
      isLoading: isSwrLoading || isRolePending,
      isRequestLoading: isSwrLoading,
      canSeeDashboard,
      canSeeLeaderboard,
      error: data || isNotFound ? undefined : error,
      isUnavailable: isNotFound,
    };
  }, [
    data,
    error,
    isSwrLoading,
    activeAwxUser,
    activePlatformUser,
    isAwxUserPending,
    isPlatformUserPending,
  ]);
}
