import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { SWRConfig } from 'swr';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { awxAPI } from '../../../common/api/awx-utils';
import { Label } from '../../../interfaces/Label';
import { JobTemplate } from '../../../interfaces/JobTemplate';
import { Project } from '../../../interfaces/Project';
import { ScheduleFormWizard } from '../types';
import { ScheduleLabelsInput } from './ScheduleLabelsInput';

const { mockUsePageWizard } = vi.hoisted(() => ({
  mockUsePageWizard:
    vi.fn<
      () => { wizardData: Partial<ScheduleFormWizard>; setWizardData: (updater: unknown) => void }
    >(),
}));

const { mockUseGetItem } = vi.hoisted(() => ({
  mockUseGetItem: vi.fn<(url: string, id?: number) => { data: Project | undefined }>(),
}));

vi.mock('@ansible/ansible-ui-framework/PageWizard/PageWizardProvider', () => ({
  usePageWizard: () => mockUsePageWizard(),
}));

vi.mock('@ansible/common-ui/crud/useGet', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ansible/common-ui/crud/useGet')>();
  return {
    ...actual,
    useGetItem: (url: string, id?: number) => mockUseGetItem(url, id),
  };
});

const apiLabels: Label[] = [
  { id: 1, name: 'dev', organization: 7 } as Label,
  { id: 2, name: 'production', organization: 7 } as Label,
];

const server = setupServer(
  http.get(awxAPI`/labels/`, () =>
    HttpResponse.json({ count: apiLabels.length, results: apiLabels, next: null })
  )
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
  mockUseGetItem.mockReturnValue({ data: undefined });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.clearAllMocks();
});
afterAll(() => server.close());

function renderInput(wizardData: Partial<ScheduleFormWizard>) {
  const setWizardData = vi.fn();
  mockUsePageWizard.mockReturnValue({
    wizardData,
    setWizardData,
  });
  return {
    setWizardData,
    user: userEvent.setup(),
    ...render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <ScheduleLabelsInput />
      </SWRConfig>
    ),
  };
}

describe('ScheduleLabelsInput', () => {
  it('renders nothing without a resource', () => {
    const { container } = renderInput({});
    expect(container).toBeEmptyDOMElement();
  });

  it('uses the resource organization for the label selector', async () => {
    const { user, setWizardData } = renderInput({
      resource: {
        id: 12,
        type: 'job_template',
        name: 'Test template',
        organization: 7,
      } as unknown as JobTemplate,
      prompt: { labels: [] } as never,
    });

    expect(await screen.findByLabelText('Labels')).toBeVisible();
    // no project lookup is needed when the resource carries an organization
    expect(mockUseGetItem).toHaveBeenCalledWith(expect.anything(), undefined);

    await user.click(screen.getByRole('textbox'));
    await user.click(await screen.findByRole('option', { name: 'dev' }));
    expect(setWizardData).toHaveBeenCalledTimes(1);
    const updater = setWizardData.mock.calls[0][0] as (
      previous: ScheduleFormWizard
    ) => Partial<ScheduleFormWizard>;
    expect(updater({ prompt: { labels: [] } } as never as ScheduleFormWizard)).toEqual({
      prompt: { labels: [{ id: 1, name: 'dev', organization: 7 }] },
    });
  });

  it('falls back to the project organization for job templates without one', async () => {
    mockUseGetItem.mockReturnValue({
      data: {
        id: 5,
        summary_fields: { organization: { id: 7, name: 'Engineering' } },
      } as unknown as Project,
    });

    renderInput({
      resource: {
        id: 12,
        type: 'job_template',
        name: 'Test template',
        organization: undefined,
        summary_fields: { project: { id: 5 } },
      } as unknown as JobTemplate,
      prompt: { labels: [] } as never,
    });

    expect(await screen.findByLabelText('Labels')).toBeVisible();
    expect(mockUseGetItem).toHaveBeenCalledWith(expect.anything(), 5);
  });
});
