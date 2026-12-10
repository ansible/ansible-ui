import { DateTime } from 'luxon';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

export function useGet24HourTime() {
  const { t } = useTranslation();
  return useCallback(
    (time: string): { hour: number; minute: number } => {
      const trimmed = time.trim();
      const parsed = DateTime.fromFormat(trimmed, 'h:mm a');
      if (!parsed.isValid) {
        // Use a static 12-hour example — interpolating the entered value can produce
        // invalid guidance like "22:00 AM or 22:00 PM".
        throw new Error(
          t('Start time must include AM or PM (for example, {{example}}).', {
            example: '3:15 PM',
          })
        );
      }
      return { hour: parsed.hour, minute: parsed.minute };
    },
    [t]
  );
}
