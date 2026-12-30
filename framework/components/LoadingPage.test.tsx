import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LoadingPage } from './LoadingPage';

describe('LoadingPage', () => {
  it('should render loading state without tabs', () => {
    render(<LoadingPage />);
    expect(document.querySelector('.pf-v6-c-spinner')).toBeInTheDocument();
  });

  it('should not render a divider without tabs (AAP-56292)', () => {
    // Without a tab bar the divider floated directly under the masthead for
    // a split second, until the loaded page replaced the loading state.
    const { container } = render(<LoadingPage />);
    expect(container.querySelector('.pf-v6-c-divider')).not.toBeInTheDocument();
  });

  it('should render tab skeleton when tabs is true', () => {
    const { container } = render(<LoadingPage tabs />);
    expect(container.querySelector('.pf-v6-c-skeleton')).toBeInTheDocument();
    expect(document.querySelector('.pf-v6-c-spinner')).toBeInTheDocument();
  });

  it('should render the divider under the tab skeleton when tabs is true', () => {
    const { container } = render(<LoadingPage tabs />);
    expect(container.querySelector('.pf-v6-c-divider')).toBeInTheDocument();
  });
});
