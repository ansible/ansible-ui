import {
  Alert,
  Button,
  InputGroup,
  InputGroupItem,
  TextInputGroup,
  TextInputGroupMain,
  TextInputGroupUtilities,
} from '@patternfly/react-core';
import { ArrowRightIcon, TimesIcon } from '@patternfly/react-icons';
import { useDebounce } from '../../hooks/useDebounce';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ToolbarFilterType } from '../PageToolbarFilter';
import { ToolbarFilterCommon } from './ToolbarFilterCommon';

const INTEGER_FILTER_ERROR_MESSAGE =
  'Enter a whole number (integer). Letters and symbols are not allowed.';

/** Filter for filtering by search with single value. */
export interface IToolbarSearchFilter
  extends Omit<IToolbarSingleTextFilter, 'type' | 'comparison'> {
  type: ToolbarFilterType.Search;
}

/** Filter for filtering by user text input with single value. */
export interface IToolbarSingleTextFilter extends ToolbarFilterCommon {
  type: ToolbarFilterType.SingleText;

  /** The placeholder text for the filter, indicating what kind of filter caprison it uses. */
  comparison: 'contains' | 'startsWith' | 'endsWith' | 'equals' | 'iregex';

  /** When true, only integer values may be applied (AAP-105708). */
  integerOnly?: boolean;
}

/** Filter for filtering by user text input with multiple values. */
export interface IToolbarMultiTextFilter extends ToolbarFilterCommon {
  /** Filter for filtering by user text input. */
  type: ToolbarFilterType.MultiText;

  /** The placeholder text for the filter, indicating what kind of filter caprison it uses. */
  comparison: 'contains' | 'startsWith' | 'endsWith' | 'equals' | 'iregex';

  /** When true, only integer values may be applied (AAP-105708). */
  integerOnly?: boolean;
}

export function ToolbarTextMultiFilter(props: {
  id?: string;
  addFilter: (value: string) => void;
  placeholder?: string;

  /** The placeholder text for the filter, indicating what kind of filter caprison it uses. */
  comparison: 'contains' | 'startsWith' | 'endsWith' | 'equals' | 'iregex';
  integerOnly?: boolean;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>();
  let placeholder = props.placeholder;
  if (!placeholder) {
    switch (props.comparison) {
      case 'contains':
        placeholder = t('contains');
        break;
      case 'startsWith':
        placeholder = t('starts with');
        break;
      case 'endsWith':
        placeholder = t('ends with');
        break;
      case 'equals':
        placeholder = t('equals');
        break;
      case 'iregex':
        placeholder = t('iregex');
        break;
    }
  }

  const applyFilter = () => {
    if (!value) return;
    if (props.integerOnly && !/^\d+$/.test(value)) {
      setError(t(INTEGER_FILTER_ERROR_MESSAGE));
      return;
    }
    setError(undefined);
    props.addFilter(value);
    setValue('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: 320 }}>
      <InputGroup>
        <InputGroupItem>
          <TextInputGroup
            data-cy={'text-input'}
            data-testid={'text-input'}
            style={{
              minWidth: 220,
              ...(error
                ? { outline: '1px solid var(--pf-t--global--border--color--status--danger--default)' }
                : {}),
            }}
          >
            <TextInputGroupMain
              id={props.id}
              value={value}
              aria-invalid={!!error}
              onChange={(e, v) => {
                const next = typeof e === 'string' ? e : v;
                setValue(next);
                if (error) setError(undefined);
              }}
              onKeyUp={(event) => {
                if (value && event.key === 'Enter') {
                  applyFilter();
                }
              }}
              placeholder={placeholder}
            />
            {value !== '' && (
              <TextInputGroupUtilities>
                <Button
                  icon={<TimesIcon />}
                  variant="plain"
                  aria-label="clear filter"
                  onClick={() => {
                    setValue('');
                    setError(undefined);
                  }}
                  style={{ opacity: value ? undefined : 0 }}
                  tabIndex={-1}
                />
              </TextInputGroupUtilities>
            )}
          </TextInputGroup>
        </InputGroupItem>

        <InputGroupItem>
          <Button
            icon={<ArrowRightIcon />}
            variant={value ? 'primary' : 'control'}
            data-cy="apply-filter"
            data-testid="apply-filter"
            aria-label="apply filter"
            onClick={applyFilter}
            tabIndex={-1}
            isDisabled={!value}
          ></Button>
        </InputGroupItem>
      </InputGroup>
      {error ? (
        <Alert
          variant="danger"
          isInline
          title={error}
          data-cy="integer-filter-error"
          data-testid="integer-filter-error"
        />
      ) : null}
    </div>
  );
}

export function ToolbarSingleTextFilter(props: {
  id?: string;
  placeholder?: string;

  /** The placeholder text for the filter, indicating what kind of filter caprison it uses. */
  comparison?: 'contains' | 'startsWith' | 'endsWith' | 'equals' | 'iregex';
  integerOnly?: boolean;
  setValue: (value: string) => void;
  value: string;
  hasKey: boolean;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(props.value ?? '');
  const [error, setError] = useState<string | undefined>();
  let placeholder = props.placeholder ?? '';
  if (!placeholder) {
    switch (props.comparison) {
      case 'contains':
        placeholder = t('contains');
        break;
      case 'startsWith':
        placeholder = t('starts with');
        break;
      case 'endsWith':
        placeholder = t('ends with');
        break;
      case 'equals':
        placeholder = t('equals');
        break;
      case 'iregex':
        placeholder = t('iregex');
        break;
    }
  }

  const setValueDebounced = useDebounce((value: string) => props.setValue(value), 200);

  useEffect(() => {
    if (!props.hasKey) {
      setValue('');
    }
  }, [props.hasKey]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: 320 }}>
      <InputGroup>
        <InputGroupItem>
          <TextInputGroup
            data-cy={'text-input'}
            data-testid={'text-input'}
            style={{
              minWidth: 220,
              ...(error
                ? { outline: '1px solid var(--pf-t--global--border--color--status--danger--default)' }
                : {}),
            }}
          >
            <TextInputGroupMain
              id={props.id}
              value={value}
              aria-invalid={!!error}
              onChange={(e, v) => {
                const next = typeof e === 'string' ? e : v;
                setValue(next);
                if (props.integerOnly && next !== '' && !/^\d+$/.test(next)) {
                  setError(t(INTEGER_FILTER_ERROR_MESSAGE));
                  setValueDebounced('');
                  return;
                }
                setError(undefined);
                setValueDebounced(next);
              }}
              placeholder={placeholder}
            />
            {value !== '' && (
              <TextInputGroupUtilities>
                <Button
                  icon={<TimesIcon />}
                  variant="plain"
                  aria-label="clear filter"
                  onClick={() => {
                    setValue('');
                    setError(undefined);
                    props.setValue('');
                  }}
                  style={{ opacity: value ? undefined : 0 }}
                  tabIndex={-1}
                />
              </TextInputGroupUtilities>
            )}
          </TextInputGroup>
        </InputGroupItem>
      </InputGroup>
      {error ? (
        <Alert
          variant="danger"
          isInline
          title={error}
          data-cy="integer-filter-error"
          data-testid="integer-filter-error"
        />
      ) : null}
    </div>
  );
}
