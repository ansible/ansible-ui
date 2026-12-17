import { Button, Icon, Popover, Stack, StackItem } from '@patternfly/react-core';
import { ExternalLinkAltIcon, OutlinedQuestionCircleIcon } from '@patternfly/react-icons';
import { ReactNode } from 'react';
import { useFrameworkTranslations } from '../useFrameworkTranslations';

export function Help(props: {
  title?: string;
  help?: string | string[] | ReactNode;
  docLink?: string;
}) {
  const { help, title, docLink } = props;
  const [translations] = useFrameworkTranslations();
  if (!help) return <></>;
  return (
    <Popover
      headerContent={title}
      bodyContent={
        <Stack hasGutter>
          {Array.isArray(help) ? (
            help.map((help, index) => <StackItem key={index}>{help}</StackItem>)
          ) : (
            <StackItem>{help}</StackItem>
          )}
          {docLink && (
            <StackItem>
              <Button
                icon={<ExternalLinkAltIcon />}
                variant="link"
                onClick={() => window.open(docLink, '_blank')}
                isInline
                type="button"
                iconPosition="end"
              >
                {translations.documentation}
              </Button>
            </StackItem>
          )}
        </Stack>
      }
    >
      <Button
        variant="plain"
        type="button"
        style={{ marginLeft: 'var(--pf-t--global--spacer--xs)' }}
        icon={
          <Icon
            size="sm"
            status="custom"
            style={
              {
                '--pf-v6-c-icon__content--m-custom--Color':
                  'var(--pf-t--global--text--color--link--default)',
              } as React.CSSProperties
            }
          >
            <OutlinedQuestionCircleIcon />
          </Icon>
        }
      />
    </Popover>
  );
}
