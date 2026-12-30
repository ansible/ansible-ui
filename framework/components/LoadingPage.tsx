import { Divider, PageSection, Skeleton } from '@patternfly/react-core';
import { Fragment } from 'react';
import { LoadingState } from './LoadingState';

export function LoadingPage(props: { breadcrumbs?: boolean; tabs?: boolean }) {
  return (
    <Fragment>
      {props.tabs && (
        <PageSection hasBodyWrapper={false} style={{ paddingTop: 8, paddingBottom: 8 }}>
          <Skeleton width="150px" />
        </PageSection>
      )}
      {/* AAP-56292: the divider belongs under the tab skeleton. Without a tab
          bar it rendered directly under the masthead for a split second,
          vanishing once the loaded page replaced this loading state. */}
      {props.tabs && <Divider />}
      <LoadingState />
    </Fragment>
  );
}
