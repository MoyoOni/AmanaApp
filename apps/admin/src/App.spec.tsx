// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';
import Dashboard from './pages/Dashboard';

describe('admin app', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  const render = (node: ReactNode) => act(() => root.render(node));
  const findCard = (title: string) =>
    Array.from(container.querySelectorAll('h3')).find((h) => h.textContent?.includes(title))?.parentElement;

  it('should redirect the home page to the dashboard', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(container.querySelector('h1')?.textContent).toBe('Amana Command Center');
  });

  it('should highlight SLA breaches only once there are some', async () => {
    render(<Dashboard />);
    expect(findCard('SLA Breaches')?.querySelector('p')?.textContent).toBe('0');
    expect(findCard('SLA Breaches')?.className).toContain('border-green-500');

    await act(async () => {});
    expect(Number(findCard('SLA Breaches')?.querySelector('p')?.textContent)).toBeGreaterThan(0);
    expect(findCard('SLA Breaches')?.className).toContain('border-red-500');
  });

  it('should show a card for each queue the ops team works through', async () => {
    await act(async () => root.render(<Dashboard />));

    for (const title of ['New Requests', 'Active Disputes', 'Pending Settlements']) {
      expect(findCard(title), title).toBeDefined();
    }
  });
});
