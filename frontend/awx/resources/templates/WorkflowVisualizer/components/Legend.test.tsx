import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Legend } from './Legend';

describe('WorkflowVisualizer Legend', () => {
  it('should list workflow node and status legend entries', () => {
    render(<Legend />);

    expect(screen.getByTestId('workflow-visualizer-legend')).toBeInTheDocument();
    expect(screen.getByText('Node types')).toBeInTheDocument();
    expect(screen.getByText('Job Template')).toBeInTheDocument();
    expect(screen.getByText('Workflow Template')).toBeInTheDocument();
    expect(screen.getByText('Node status types')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByText('Run status types')).toBeInTheDocument();
    expect(screen.getByText('Run on success')).toBeInTheDocument();
  });
});
