import { IFilterState, IToolbarFilter } from '@ansible/ansible-ui-framework';
import { AwxItemsResponse } from '@ansible/awx-ui/common/AwxItemsResponse';
import { useScrollControls } from '@ansible/awx-ui/views/jobs/JobOutput/useScrollControls';
import { requestGet } from '@ansible/common-ui/crud/Data';
import { useGet } from '@ansible/common-ui/crud/useGet';
import { PageSection } from '@patternfly/react-core';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import styled from 'styled-components';
import { useVirtualizedList } from '../../..//common/utils/useVirtualized';
import { getFiltersQueryString } from '../../../awx/views/jobs/JobOutput/useJobOutput';
import { PageControls } from '../../../common/PageControls';
import { edaAPI } from '../../common/eda-utils';
import { EdaActivationInstanceLog } from '../../interfaces/EdaActivationInstanceLog';
import { ActivationInstanceOutputRow } from './ActivationInstanceOutputRow';

// Matches eda-server LogPagination.max_page_size; larger page_size values are clamped.
export const LOG_PAGE_SIZE = 5000;

const ScrollContainer = styled.div`
  overflow: auto;
  background-color: var(--pf-t--global--background--color--primary--default);
  font-size: var(--pf-t--global--font--size--body--sm);
  border-bottom: 1px solid var(--pf-t--global--border--color--default);
`;

const Section = styled(PageSection)`
  display: flex;
  flex-direction: column;
  height: calc(100vh - 550px);
  padding: 0px 24px 24px 24px;
  background-color: var(--pf-t--global--background--color--primary--default);
`;

interface IActivationInstanceEventsProps {
  toolbarFilters: IToolbarFilter[];
  filterState: IFilterState;
  isFollowModeEnabled: boolean;
  setIsFollowModeEnabled: (isFollowModeEnabled: boolean) => void;
  isRunning: boolean;
}

export function ActivationInstanceEvents(props: IActivationInstanceEventsProps) {
  const [activationInstanceLog, setActivationInstanceLog] =
    useState<AwxItemsResponse<EdaActivationInstanceLog>>();
  const [firstLineNumber, setFirstLineNumber] = useState(1);

  const params = useParams<{ instanceId: string }>();
  const { toolbarFilters, filterState, isFollowModeEnabled, setIsFollowModeEnabled, isRunning } =
    props;

  const logsUrl = edaAPI`/activation-instances/${params.instanceId ?? ''}/logs/`;
  const filterString = getFiltersQueryString(toolbarFilters, filterState);
  const filterQuery = filterString ? `&${filterString}` : '';
  // Filters go on the count request too, so the last page computed from count exists.
  const { data: activationInstanceLogInfo } = useGet<AwxItemsResponse<EdaActivationInstanceLog>>(
    `${logsUrl}?page_size=1${filterQuery}`
  );
  const count = activationInstanceLogInfo?.count;
  const latestFetchRef = useRef(0);

  useEffect(() => {
    // Bump before the early return so a run still in flight is superseded while count reloads.
    const fetchId = ++latestFetchRef.current;
    const isSuperseded = () => fetchId !== latestFetchRef.current;
    if (count === undefined) {
      return;
    }
    const fetchPage = (page: number) =>
      requestGet<AwxItemsResponse<EdaActivationInstanceLog>>(
        `${logsUrl}?page=${page}&page_size=${LOG_PAGE_SIZE}${filterQuery}`
      );

    // Show the newest lines: the last page, plus the previous page when the last one is partial.
    async function fetchData(logCount: number) {
      const lastPage = Math.max(1, Math.ceil(logCount / LOG_PAGE_SIZE));
      const firstPage = lastPage > 1 && logCount % LOG_PAGE_SIZE !== 0 ? lastPage - 1 : lastPage;
      const pages = await Promise.all(
        Array.from({ length: lastPage - firstPage + 1 }, (_, i) => fetchPage(firstPage + i))
      );
      if (isSuperseded()) {
        return;
      }
      setActivationInstanceLog({
        ...pages[pages.length - 1],
        results: pages.flatMap((page) => page.results),
      });
      setFirstLineNumber((firstPage - 1) * LOG_PAGE_SIZE + 1);
    }

    // A page can 404 when count is stale (cached or a purge ran); clear rows rather than show
    // rows from an older query. The next count change re-runs this effect.
    fetchData(count).catch(() => {
      if (!isSuperseded()) {
        setActivationInstanceLog(undefined);
      }
    });
  }, [logsUrl, filterQuery, count]);

  const estimatedMaxLines = (activationInstanceLog?.results.length ?? 0) * 10;
  const outputLineChars = String(estimatedMaxLines).length;
  const containerRef = useRef<HTMLDivElement>(null);

  const { handleScroll, scrollToTop, scrollToBottom, scrollPageDown, scrollPageUp } =
    useScrollControls(
      containerRef,
      isFollowModeEnabled,
      setIsFollowModeEnabled,
      activationInstanceLog?.results.length ?? 0,
      isRunning
    );

  const { beforeRowsCount, beforeRowsHeight, visibleItems, afterRowsHeight, setRowHeight } =
    useVirtualizedList<EdaActivationInstanceLog>(
      containerRef,
      activationInstanceLog?.results ?? [],
      handleScroll
    );

  return (
    <Section>
      <PageControls
        onScrollFirst={scrollToTop}
        onScrollLast={scrollToBottom}
        onScrollNext={scrollPageDown}
        onScrollPrevious={scrollPageUp}
        isFlatMode={true}
        isTemplateJob={false}
      />
      <ScrollContainer ref={containerRef}>
        <pre>
          <div
            className="output-grid"
            style={{ '--output-line-chars': outputLineChars } as { [key: string]: string | number }}
          >
            <div style={{ height: beforeRowsHeight }} />
            {visibleItems?.map((row, i) => (
              <ActivationInstanceOutputRow
                key={row.id}
                index={beforeRowsCount + i}
                lineNumber={firstLineNumber + beforeRowsCount + i}
                row={row}
                setHeight={setRowHeight}
              />
            ))}
            <div style={{ height: afterRowsHeight }} />
          </div>
        </pre>
      </ScrollContainer>
    </Section>
  );
}
