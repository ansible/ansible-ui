import { SkeletonTable } from '@patternfly/react-component-groups';
import skeletonStyles from '@patternfly/react-styles/css/components/Skeleton/skeleton';
import { useTranslation } from 'react-i18next';
import styled from 'styled-components';

const LoadingSkeletonTable = styled(SkeletonTable)`
  .${skeletonStyles.skeleton} {
    --pf-v6-c-skeleton--Height: 27px;
  }
`;

export function PageLoadingTable({ rows = 10 }: { rows?: number }) {
  const { t } = useTranslation();
  return (
    <LoadingSkeletonTable
      aria-label={t('Loading')}
      className="page-table"
      gridBreakPoint=""
      rowsCount={rows}
      columnsCount={1}
      hasHeader={false}
    />
  );
}
