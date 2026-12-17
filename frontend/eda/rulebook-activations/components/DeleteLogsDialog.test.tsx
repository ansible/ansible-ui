import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DeleteLogsDialog } from './DeleteLogsDialog';

const target = { id: 1, name: 'Watcher', scope: 'activation' } as const;

describe('DeleteLogsDialog', () => {
  it('names the target and defaults to deleting all logs', () => {
    render(<DeleteLogsDialog targets={[target]} onClose={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getAllByText('Permanently delete logs').length).toBeGreaterThan(0);
    expect(screen.getByText('Watcher')).toBeInTheDocument();
    expect(screen.getByLabelText('Delete all logs')).toBeChecked();
  });

  it('requires the confirmation checkbox', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<DeleteLogsDialog targets={[target]} onClose={vi.fn()} onConfirm={onConfirm} />);
    const submit = screen.getByRole('button', { name: 'Delete logs' });
    expect(submit).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    await user.click(submit);
    expect(onConfirm).toHaveBeenCalledWith({ mode: 'all', date: '', days: 7 });
  });

  it('submits whole days set with the stepper or typed in', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<DeleteLogsDialog targets={[target]} onClose={vi.fn()} onConfirm={onConfirm} />);
    await user.click(screen.getByLabelText('Delete logs older than'));
    await user.click(screen.getByRole('button', { name: 'Minus' }));
    await user.click(screen.getByRole('button', { name: 'Plus' }));
    await user.click(screen.getByRole('button', { name: 'Plus' }));
    expect(screen.getByLabelText('Days to keep')).toHaveValue(8);
    // one change event: clearing first would clamp to 1 before the typing
    fireEvent.change(screen.getByLabelText('Days to keep'), { target: { value: '12.5' } });
    expect(screen.getByLabelText('Days to keep')).toHaveValue(12);
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Delete logs' }));
    expect(onConfirm).toHaveBeenCalledWith({ mode: 'days', date: '', days: 12 });
  });

  it('switches back to deleting all logs', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<DeleteLogsDialog targets={[target]} onClose={vi.fn()} onConfirm={onConfirm} />);
    await user.click(screen.getByLabelText('Delete logs older than'));
    await user.click(screen.getByLabelText('Delete all logs'));
    expect(screen.getByLabelText('Days to keep')).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Delete logs' }));
    expect(onConfirm).toHaveBeenCalledWith({ mode: 'all', date: '', days: 7 });
  });

  it('opens the calendar outside the dialog so it is not clipped', async () => {
    const user = userEvent.setup();
    render(<DeleteLogsDialog targets={[target]} onClose={vi.fn()} onConfirm={vi.fn()} />);
    await user.click(screen.getByLabelText('Delete logs older than (UTC date)'));
    await user.click(screen.getByRole('button', { name: 'Toggle date picker' }));
    await waitFor(() =>
      expect(document.querySelector('.pf-v6-c-calendar-month')).toBeInTheDocument()
    );
    const calendar = document.querySelector<HTMLElement>('.pf-v6-c-calendar-month');
    expect(screen.getByRole('dialog', { name: 'Permanently delete logs' })).not.toContainElement(
      calendar
    );
  });

  it('rejects a future date', async () => {
    const user = userEvent.setup();
    render(<DeleteLogsDialog targets={[target]} onClose={vi.fn()} onConfirm={vi.fn()} />);
    await user.click(screen.getByLabelText('Delete logs older than (UTC date)'));
    await user.type(screen.getByLabelText('Delete logs older than date'), '2999-01-01');
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('button', { name: 'Delete logs' })).toBeDisabled();
  });

  it('rejects a day that does not exist', async () => {
    const user = userEvent.setup();
    render(<DeleteLogsDialog targets={[target]} onClose={vi.fn()} onConfirm={vi.fn()} />);
    await user.click(screen.getByLabelText('Delete logs older than (UTC date)'));
    const input = screen.getByLabelText('Delete logs older than date');
    await user.type(input, '2025-02-31');
    await user.tab();
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByText('Invalid date')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete logs' })).toBeDisabled();
  });

  it('submits a past date', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<DeleteLogsDialog targets={[target]} onClose={vi.fn()} onConfirm={onConfirm} />);
    await user.click(screen.getByLabelText('Delete logs older than (UTC date)'));
    await user.type(screen.getByLabelText('Delete logs older than date'), '2025-01-01');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Delete logs' }));
    expect(onConfirm).toHaveBeenCalledWith({ mode: 'date', date: '2025-01-01', days: 7 });
  });

  it('joins a few target names into one list', () => {
    const three = ['A', 'B', 'C'].map((name, id) => ({ id, name, scope: 'activation' as const }));
    render(<DeleteLogsDialog targets={three} onClose={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByText('A, B, and C')).toBeInTheDocument();
  });

  it('summarises five or more targets by count', () => {
    const many = [1, 2, 3, 4, 5].map((id) => ({
      id,
      name: `a${id}`,
      scope: 'activation' as const,
    }));
    render(<DeleteLogsDialog targets={many} onClose={vi.fn()} onConfirm={vi.fn()} />);
    expect(
      screen.getByText(/This deletes stored database logs for 5 selected activations\./)
    ).toBeInTheDocument();
  });
});
