import { useGet } from '../../../../common/crud/useGet';
import { ISubscriptionCosts } from '../types';
import { metricsAPI } from '../../../common/api/metrics-utils';
import { useAwxActiveUser } from '../../../common/useAwxActiveUser';
import { usePlatformActiveUser } from '@ansible/platform-ui/main/PlatformActiveUserProvider';

interface IGetReportSubscriptionCosts {
  subscriptionCosts: ISubscriptionCosts[] | undefined;
  refresh: () => void;
  isLoading: boolean;
  error: Error | undefined;
}

export const SUBSCRIPTION_COSTS_URL = metricsAPI`/dashboard_reports/subscription_costs/`;

export function useCanReadCostSettings(): boolean {
  const { activeAwxUser } = useAwxActiveUser();
  const { activePlatformUser } = usePlatformActiveUser();
  return !!(
    activeAwxUser?.is_superuser ||
    activeAwxUser?.is_system_auditor ||
    activePlatformUser?.is_superuser ||
    activePlatformUser?.is_platform_auditor
  );
}

export function useGetReportSubscriptionCosts(): IGetReportSubscriptionCosts {
  const canReadCostSettings = useCanReadCostSettings();
  const {
    data: subscriptionCosts,
    refresh,
    isLoading,
    error,
  } = useGet<ISubscriptionCosts[]>(canReadCostSettings ? SUBSCRIPTION_COSTS_URL : undefined);

  return { subscriptionCosts, refresh, isLoading, error };
}
