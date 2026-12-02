import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ResponsiveContainer } from './ResponsiveContainer';

describe('ResponsiveContainer', () => {
  it('reports the default width, tracks resize events, and removes its listener', async () => {
    const setWidth = vi.fn();
    const { container, unmount } = render(
      <ResponsiveContainer setWidth={setWidth} height={300}>
        <p>chart content</p>
      </ResponsiveContainer>
    );
    const root = container.firstElementChild as HTMLDivElement;

    await waitFor(() => expect(setWidth).toHaveBeenLastCalledWith(500));
    expect(screen.getByText('chart content')).toBeInTheDocument();

    Object.defineProperty(root, 'clientWidth', { configurable: true, value: 320 });
    await act(() => window.dispatchEvent(new Event('resize')));
    expect(setWidth).toHaveBeenLastCalledWith(320);

    const callsBeforeUnmount = setWidth.mock.calls.length;
    unmount();
    await act(() => window.dispatchEvent(new Event('resize')));
    expect(setWidth).toHaveBeenCalledTimes(callsBeforeUnmount);
  });

  it('renders the empty child default', () => {
    const { container } = render(<ResponsiveContainer setWidth={vi.fn()} height={200} />);
    expect(container.querySelectorAll('div')).toHaveLength(2);
  });
});
