/* eslint-disable i18next/no-literal-string */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageLoadingTable } from './PageLoadingTable';

describe('PageLoadingTable', () => {
  it('should render 10 single-cell skeleton rows without a header by default', () => {
    render(<PageLoadingTable />);
    const table = within(screen.getByRole('grid', { name: 'Loading' }));
    const rows = table.getAllByRole('row');
    expect(rows).toHaveLength(10);
    expect(table.queryByRole('columnheader')).not.toBeInTheDocument();
    expect(table.getAllByRole('cell')).toHaveLength(10);
  });

  it('should render custom row count via rows prop', () => {
    render(<PageLoadingTable rows={5} />);
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(5);
  });
});
