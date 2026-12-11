import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { PageDetail } from './PageDetail';
import { PageDetails } from './PageDetails';
import { PageSettingsProvider } from '../PageSettings/PageSettingsProvider';

describe('PageDetail', () => {
  test('renders a dt/dd pair when a label is given', () => {
    render(
      <PageSettingsProvider>
        <PageDetails>
          <PageDetail label="Name">Example value</PageDetail>
        </PageDetails>
      </PageSettingsProvider>
    );
    const term = screen.getByText('Name');
    const description = screen.getByText('Example value');
    expect(term.closest('dt')).not.toBeNull();
    expect(description.closest('dd')).not.toBeNull();
  });

  test('renders a plain block instead of an orphaned dd when no label is given', () => {
    const { container } = render(
      <PageSettingsProvider>
        <PageDetails>
          <PageDetail label="Name">Example value</PageDetail>
          <PageDetail fullWidth>
            <div>Unlabeled block content</div>
          </PageDetail>
        </PageDetails>
      </PageSettingsProvider>
    );

    const content = screen.getByText('Unlabeled block content');
    expect(content.closest('dd')).toBeNull();

    // Every dd directly under the list must be preceded by a dt (axe: definition-list, dlitem).
    const dl = container.querySelector('dl');
    expect(dl).not.toBeNull();
    const dds = dl!.querySelectorAll('dd');
    dds.forEach((dd) => {
      expect(dd.previousElementSibling?.tagName).toBe('DT');
    });
  });

  test('renders nothing for empty or undefined children', () => {
    const { container } = render(
      <PageSettingsProvider>
        <PageDetails>
          <PageDetail label="Empty">{''}</PageDetail>
          <PageDetail label="Undefined">{undefined}</PageDetail>
        </PageDetails>
      </PageSettingsProvider>
    );
    expect(container.querySelector('dt')).toBeNull();
    expect(container.querySelector('dd')).toBeNull();
  });
});
