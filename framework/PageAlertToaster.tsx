import { Alert, AlertActionCloseButton, AlertGroup, AlertProps } from '@patternfly/react-core';
import { ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react';

export interface IPageAlertToaster {
  addAlert: (alert: AlertProps) => void;
  removeAlert: (alert: AlertProps) => void;
  replaceAlert: (oldAlert: AlertProps, newAlert: AlertProps) => void;
  removeAlerts: (filter?: (alert: AlertProps) => boolean) => void;
}

function stripTimeout(alert: AlertProps): AlertProps {
  if (!Number.isInteger(alert.timeout)) return alert;
  const { timeout, ...alertWithoutTimeout } = alert;
  void timeout;
  return alertWithoutTimeout;
}

/** Shallowly compares props; object-valued props compare by reference. */
function alertsMatch(first: AlertProps, second: AlertProps): boolean {
  const firstWithoutTimeout = stripTimeout(first);
  const secondWithoutTimeout = stripTimeout(second);
  const firstKeys = Object.keys(firstWithoutTimeout) as Array<keyof AlertProps>;
  const secondKeys = Object.keys(secondWithoutTimeout) as Array<keyof AlertProps>;

  return (
    firstKeys.length === secondKeys.length &&
    firstKeys.every((key) => Object.is(firstWithoutTimeout[key], secondWithoutTimeout[key]))
  );
}

function replaceAlertInList(
  alerts: AlertProps[],
  oldAlert: AlertProps,
  preparedAlert: AlertProps
): AlertProps[] {
  const oldAlertIndex = alerts.findIndex((alert) => alertsMatch(alert, oldAlert));
  if (oldAlertIndex === -1) {
    return alerts;
  }
  const newAlerts = [...alerts];
  newAlerts[oldAlertIndex] = preparedAlert;
  return newAlerts;
}

function addAlertToList(alerts: AlertProps[], preparedAlert: AlertProps): AlertProps[] {
  const alertIndex = alerts.findIndex((existingAlert) => alertsMatch(existingAlert, preparedAlert));
  if (alertIndex === -1) {
    return [...alerts, preparedAlert];
  }

  const newAlerts = [...alerts];
  newAlerts[alertIndex] = preparedAlert;
  return newAlerts;
}

export const PageAlertToasterContext = createContext<IPageAlertToaster>({
  addAlert: () => null,
  removeAlert: () => null,
  replaceAlert: () => null,
  removeAlerts: () => null,
});
export function usePageAlertToaster(): IPageAlertToaster {
  return useContext(PageAlertToasterContext);
}

export function PageAlertToasterProvider(props: { children: ReactNode }) {
  const [toasterAlerts, setToasterAlerts] = useState<AlertProps[]>([]);
  const alertTimeouts = useRef(new Map<AlertProps, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const activeAlerts = new Set(toasterAlerts);
    for (const [alert, timeoutId] of alertTimeouts.current) {
      if (!activeAlerts.has(alert)) {
        clearTimeout(timeoutId);
        alertTimeouts.current.delete(alert);
      }
    }
  }, [toasterAlerts]);

  useEffect(
    () => () => {
      for (const timeoutId of alertTimeouts.current.values()) {
        clearTimeout(timeoutId);
      }
      alertTimeouts.current.clear();
    },
    []
  );

  const [pageAlertToaster] = useState<IPageAlertToaster>(() => {
    function clearAlertTimeout(alert: AlertProps) {
      for (const [timedAlert, timeoutId] of alertTimeouts.current) {
        if (alertsMatch(timedAlert, alert)) {
          clearTimeout(timeoutId);
          alertTimeouts.current.delete(timedAlert);
        }
      }
    }

    function removeAlerts(filter?: (alert: AlertProps) => boolean) {
      const shouldKeepTimedAlert = new Map<AlertProps, boolean>();
      for (const [alert, timeoutId] of alertTimeouts.current) {
        const shouldKeep = filter?.(alert) ?? false;
        shouldKeepTimedAlert.set(alert, shouldKeep);
        if (!shouldKeep) {
          clearTimeout(timeoutId);
          alertTimeouts.current.delete(alert);
        }
      }

      setToasterAlerts((alerts) =>
        filter ? alerts.filter((alert) => shouldKeepTimedAlert.get(alert) ?? filter(alert)) : []
      );
    }
    function removeAlert(alert: AlertProps) {
      clearAlertTimeout(alert);
      setToasterAlerts((alerts) => alerts.filter((a) => !alertsMatch(a, alert)));
    }

    function prepareAlert(alert: AlertProps) {
      const alertWithoutTimeout = stripTimeout(alert);
      if (alertWithoutTimeout === alert) return alert;

      const timeoutId = setTimeout(() => {
        if (alertTimeouts.current.get(alertWithoutTimeout) !== timeoutId) return;

        alertTimeouts.current.delete(alertWithoutTimeout);
        removeAlert(alertWithoutTimeout);
      }, alert.timeout as number);
      alertTimeouts.current.set(alertWithoutTimeout, timeoutId);
      return alertWithoutTimeout;
    }

    function addAlert(alert: AlertProps) {
      const preparedAlert = prepareAlert(alert);
      setToasterAlerts((alerts) => addAlertToList(alerts, preparedAlert));
    }
    function replaceAlert(oldAlert: AlertProps, alert: AlertProps) {
      clearAlertTimeout(oldAlert);
      const preparedAlert = prepareAlert(alert);
      setToasterAlerts((alerts) => replaceAlertInList(alerts, oldAlert, preparedAlert));
    }
    return { addAlert, removeAlert, removeAlerts, replaceAlert };
  });
  return (
    <PageAlertToasterContext.Provider value={pageAlertToaster}>
      <AlertGroup
        data-cy="alert-toaster"
        data-testid="alert-toaster"
        isToast
        isLiveRegion
        hasAnimations
      >
        {toasterAlerts.map((alertProps, index) => (
          <Alert
            {...alertProps}
            key={alertProps.key ?? alertProps.id ?? index}
            actionClose={
              <AlertActionCloseButton onClose={() => pageAlertToaster.removeAlert(alertProps)} />
            }
          />
        ))}
      </AlertGroup>
      {props.children}
    </PageAlertToasterContext.Provider>
  );
}

export function errorToAlertProps(err: unknown): AlertProps {
  if (err instanceof Error) {
    return {
      title: err.message,
      variant: 'danger',
      timeout: 2000,
    };
  } else {
    return {
      title: 'Unknown',
      variant: 'danger',
      timeout: 2000,
    };
  }
}
