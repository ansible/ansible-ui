import {
  Button,
  Checkbox,
  DatePicker,
  Flex,
  Form,
  FormGroup,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
  NumberInput,
  Radio,
  Stack,
} from '@patternfly/react-core';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { DeleteLogsOptions, DeleteLogsTarget } from '../hooks/purgeRequest';

const MANY_TARGETS = 5;

const todayUtc = () => new Date().toISOString().slice(0, 10);
// rejects impossible days such as 2026-02-31, which Date would roll over
const isCalendarDate = (value: string) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
// DatePicker hands validators a local-midnight Date for the picked day
const pickedDay = (value: Date) =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;

interface DeleteLogsDialogProps {
  targets: readonly DeleteLogsTarget[];
  onClose: () => void;
  onConfirm: (options: DeleteLogsOptions) => void;
}

export function DeleteLogsDialog({ targets, onClose, onConfirm }: DeleteLogsDialogProps) {
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState<DeleteLogsOptions['mode']>('all');
  const [date, setDate] = useState('');
  const [days, setDays] = useState(7);
  const [confirmed, setConfirmed] = useState(false);

  const isDateValid = isCalendarDate(date) && date <= todayUtc();
  const isValid = confirmed && (mode === 'all' || (mode === 'days' ? days > 0 : isDateValid));
  const hasManyTargets = targets.length >= MANY_TARGETS;
  const targetNames = new Intl.ListFormat(i18n.language, {
    style: 'long',
    type: 'conjunction',
  }).format(targets.map((target) => target.name));
  const unaffected = t(
    'Rulebook activations will continue running, and system logs on activation workers remain unaffected.'
  );

  return (
    <Modal
      variant={ModalVariant.medium}
      isOpen
      onClose={onClose}
      aria-label={t('Permanently delete logs')}
    >
      <ModalHeader
        title={t('Permanently delete logs')}
        titleIconVariant="warning"
        description={
          hasManyTargets ? (
            <>
              {t('This deletes stored database logs for {{count}} selected activations.', {
                count: targets.length,
              })}{' '}
              {unaffected}
            </>
          ) : (
            <>
              <Trans>
                This deletes stored database logs for <strong>{targetNames}</strong>.
              </Trans>{' '}
              {unaffected}
            </>
          )
        }
      />
      <ModalBody>
        <Form>
          <FormGroup fieldId="delete-logs-period">
            <Stack hasGutter>
              <Radio
                id="delete-logs-all"
                name="delete-logs-period"
                label={t('Delete all logs')}
                isChecked={mode === 'all'}
                onChange={() => setMode('all')}
              />
              <Flex
                alignItems={{ default: 'alignItemsCenter' }}
                spaceItems={{ default: 'spaceItemsSm' }}
              >
                <Radio
                  id="delete-logs-older-than"
                  name="delete-logs-period"
                  label={t('Delete logs older than (UTC date)')}
                  isChecked={mode === 'date'}
                  onChange={() => setMode('date')}
                />
                <DatePicker
                  value={date}
                  onChange={(_event, value) => setDate(value)}
                  // an invalid Date makes the picker show its "Invalid date" error
                  dateParse={(value) =>
                    isCalendarDate(value) ? new Date(`${value}T00:00:00`) : new Date(Number.NaN)
                  }
                  validators={[
                    (value: Date) =>
                      pickedDay(value) > todayUtc() ? t('Date cannot be in the future') : '',
                  ]}
                  isDisabled={mode !== 'date'}
                  aria-label={t('Delete logs older than date')}
                  placeholder="YYYY-MM-DD"
                  // inline popover is clipped by the ModalBody scroll container
                  appendTo={() => document.body}
                />
              </Flex>
              <Flex
                alignItems={{ default: 'alignItemsCenter' }}
                spaceItems={{ default: 'spaceItemsSm' }}
              >
                <Radio
                  id="delete-logs-keep-days"
                  name="delete-logs-period"
                  label={t('Delete logs older than')}
                  isChecked={mode === 'days'}
                  onChange={() => setMode('days')}
                />
                <NumberInput
                  value={days}
                  min={1}
                  onMinus={() => setDays((value) => Math.max(1, value - 1))}
                  onPlus={() => setDays((value) => value + 1)}
                  // whole days only; the API would accept P7.5D, but the stepper counts days
                  onChange={(event) =>
                    setDays(Math.max(1, Math.trunc(Number(event.currentTarget.value)) || 1))
                  }
                  isDisabled={mode !== 'days'}
                  inputAriaLabel={t('Days to keep')}
                />
                <span>{t('days')}</span>
              </Flex>
            </Stack>
          </FormGroup>
          <Checkbox
            id="delete-logs-confirm"
            label={t(
              'Yes, I confirm that I want to permanently delete these logs and understand that this action cannot be undone.'
            )}
            isChecked={confirmed}
            onChange={(_event, checked) => setConfirmed(checked)}
          />
        </Form>
      </ModalBody>
      <ModalFooter>
        <Button
          variant="danger"
          onClick={() => onConfirm({ mode, date, days })}
          isDisabled={!isValid}
        >
          {t('Delete logs')}
        </Button>
        <Button variant="link" onClick={onClose}>
          {t('Cancel')}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
