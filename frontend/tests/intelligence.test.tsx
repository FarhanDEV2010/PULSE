import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IntelligenceSurface } from '../src/components/IntelligenceSurface';

const surfaces = [
  { name: 'Persian Benchmark', id: 'persian', heading: 'Language is part of the test.' },
  { name: 'Response Diff', id: 'diff', heading: 'Two responses. One shared starting point.' },
  { name: 'Blind Arena', id: 'arena', heading: 'Read without the reputation.' },
  { name: 'AI Autopsy', id: 'autopsy', heading: 'Read the record. Withhold the verdict.' },
  { name: 'Cost Optimizer', id: 'optimizer', heading: 'Cheaper is not the same as better.' },
  { name: 'Regression Monitor', id: 'regression', heading: 'Same conditions. Then ask what changed.' },
  { name: 'Community', id: 'community', heading: 'Your workspace is not a public feed.' },
];

beforeEach(() => { vi.stubGlobal('fetch', vi.fn()); });

function mount(name: string, preview = true) {
  const navigate = vi.fn();
  const result = render(<IntelligenceSurface name={name} onNavigate={navigate} preview={preview} />);
  return { ...result, navigate, user: userEvent.setup() };
}

for (const preview of [true, false]) {
  describe(preview ? 'Pages Intelligence guides' : 'Local Intelligence guides', () => {
    it.each(surfaces)('$name has its own body, not a repeated hub', ({ name, id, heading }) => {
      const { container } = mount(name, preview);
      expect(container.querySelector('[data-intelligence-surface]')).toHaveAttribute('data-intelligence-surface', id);
      expect(screen.getByRole('heading', { name: heading, level: 2 })).toBeInTheDocument();
      expect(container.querySelector('.intelligence-grid')).toBeNull();
      expect(container.querySelector('input, textarea, form')).toBeNull();
      const boundary = screen.getByRole('complementary', { name: `${name} availability` });
      expect(boundary).toHaveTextContent(preview ? 'Static preview · no backend' : 'Methodology guide · no analysis is run here');
      expect(fetch).not.toHaveBeenCalled();
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.length).toBe(0);
    });
  });
}

describe('Purpose-specific Intelligence controls', () => {
  it('lists all seven destinations only in the hub', async () => {
    const { user, navigate } = mount('Intelligence surfaces');
    for (const { name } of surfaces) {
      await user.click(screen.getByRole('button', { name: `Explore ${name}`, exact: true }));
      expect(navigate).toHaveBeenLastCalledWith('advanced', name);
    }
    expect(screen.getAllByRole('button', { name: /^Explore / })).toHaveLength(7);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps Persian spelling specimens labeled and supports keyboard rubric tabs', async () => {
    const { user } = mount('Persian Benchmark');
    expect(screen.getByText('فارسی').closest('[lang]')).toHaveAttribute('lang', 'fa');
    const orthography = screen.getByRole('tab', { name: 'Orthography' });
    orthography.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Instructions' })).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Separate following directions from knowing facts.');
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'References' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('A reference is a scoring contract, not a universal truth.');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('separates two empty response panes and changes the comparison method guide', async () => {
    const { user } = mount('Response Diff');
    for (const letter of ['A', 'B']) {
      expect(within(screen.getByRole('region', { name: `Response ${letter}` })).getByText('No response selected')).toBeInTheDocument();
    }
    await user.click(screen.getByRole('tab', { name: 'JSON structure' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Invalid JSON must remain a visible parse failure');
    expect(screen.getByRole('button', { name: 'Compare stored responses' })).toBeDisabled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('explores the arena protocol without simulating a session, vote, or identity reveal', async () => {
    const { user } = mount('Blind Arena');
    await user.click(screen.getByRole('button', { name: /03.*Reveal/ }));
    expect(screen.getByRole('heading', { name: 'Reveal only after a recorded vote.' })).toBeInTheDocument();
    expect(screen.getAllByText('Identity withheld')).toHaveLength(2);
    for (const name of ['Prefer A', 'Tie', 'Prefer B']) expect(screen.getByRole('button', { name, exact: true })).toBeDisabled();
    expect(screen.getByText('Layout preview only · no session has been created')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('opens evidence questions instead of inventing an autopsy diagnosis', async () => {
    const { user } = mount('AI Autopsy');
    const summary = screen.getByText('A reference mismatch is not a root cause.');
    await user.click(summary);
    expect(summary.closest('details')).toHaveAttribute('open');
    expect(screen.getByText(/No run evidence has been loaded/)).toBeInTheDocument();
    expect(screen.getByText('Observed fact ≠ possible explanation ≠ verified cause.')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('explains unknown costs without calculating savings or touching spending controls', async () => {
    const { user } = mount('Cost Optimizer');
    await user.click(screen.getByRole('tab', { name: 'Cost first' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Unknown pricing is not zero cost.');
    expect(screen.getByText(/No candidates ranked/)).toHaveTextContent('No savings estimated.');
    expect(document.querySelector('input, form')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('explains regression limitations without starting a monitor or fetching snapshots', async () => {
    const { user } = mount('Regression Monitor');
    const summary = screen.getByText('What would a regression flag actually mean?');
    await user.click(summary);
    expect(summary.closest('details')).toHaveAttribute('open');
    expect(screen.getByText('No monitor is running')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check persisted history' })).toBeDisabled();
    expect(screen.getByText(/This page starts no polling or monitoring task/)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps community publication disabled while allowing privacy guidance to expand', async () => {
    const { user } = mount('Community');
    const summary = screen.getByText('Review prompt and response privacy.');
    await user.click(summary);
    expect(summary.closest('details')).toHaveAttribute('open');
    expect(screen.getByRole('heading', { name: 'No public reports are hosted.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish report' })).toBeDisabled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('returns to the real evidence path without mounting analysis requests', async () => {
    const { user, navigate } = mount('Response Diff', false);
    await user.click(screen.getByRole('button', { name: 'Explore experiment history' }));
    expect(navigate).toHaveBeenCalledWith('experiments');
    expect(fetch).not.toHaveBeenCalled();
  });
});
