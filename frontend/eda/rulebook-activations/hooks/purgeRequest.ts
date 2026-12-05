export type DeleteLogsTarget = Readonly<{
  id: number;
  name: string;
  scope: 'activation' | 'instance';
}>;

export type DeleteLogsOptions = Readonly<{
  mode: 'all' | 'date' | 'days';
  date: string;
  days: number;
}>;

export type PurgeRequest = {
  activation_ids?: number[];
  activation_instance_ids?: number[];
  'purge-all-logs'?: true;
  before_date?: string;
  retention_duration?: string;
};

function purgeCutoff(options: DeleteLogsOptions): PurgeRequest {
  if (options.mode === 'all') return { 'purge-all-logs': true };
  if (options.mode === 'date') return { before_date: options.date };
  return { retention_duration: `P${options.days}D` };
}

export function buildPurgeRequest(
  targets: readonly DeleteLogsTarget[],
  options: DeleteLogsOptions
): PurgeRequest {
  // without selectors the API purges globally; never send that from the UI
  if (targets.length === 0) throw new Error('No logs selected for deletion');
  const ids = (scope: DeleteLogsTarget['scope']) =>
    targets.filter((target) => target.scope === scope).map((target) => target.id);
  const activationIds = ids('activation');
  const instanceIds = ids('instance');
  return {
    ...(activationIds.length ? { activation_ids: activationIds } : {}),
    ...(instanceIds.length ? { activation_instance_ids: instanceIds } : {}),
    ...purgeCutoff(options),
  };
}
