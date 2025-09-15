import { render } from '@testing-library/preact';
import { describe, it, expect } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders without crashing', () => {
    const { container } = render(<App />);
    expect(container).toBeInTheDocument();
  });

  it('displays the app title', () => {
    const { getByText } = render(<App />);
    expect(getByText('Piano Learning Tool')).toBeInTheDocument();
  });

  it('shows coming soon message', () => {
    const { getByText } = render(<App />);
    expect(getByText('🎹 Coming Soon')).toBeInTheDocument();
  });
});