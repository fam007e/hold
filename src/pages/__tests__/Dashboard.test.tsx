import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Dashboard } from '../Dashboard';

const mockImportHolds = vi.fn();
const mockAddNotification = vi.fn();
const mockUnlock = vi.fn();

let mockIsLocked = false;

vi.mock('@/hooks/useHolds', () => ({
  useHolds: () => ({
    holds: [],
    loading: false,
    importHolds: mockImportHolds,
  }),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    isLocked: mockIsLocked,
    unlock: mockUnlock,
  }),
}));

vi.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({
    addNotification: mockAddNotification,
  }),
}));

describe('Dashboard vault import', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsLocked = false;
  });

  const renderDashboard = () =>
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

  it('imports valid JSON backup via importHolds and notifies user', async () => {
    mockImportHolds.mockResolvedValue({ imported: 2, skipped: 0 });
    renderDashboard();

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const payload = JSON.stringify([{ title: 'A', counterparty: 'B' }, { title: 'C', counterparty: 'D' }]);
    const file = new File([payload], 'backup.json', { type: 'application/json' });

    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(mockImportHolds).toHaveBeenCalledWith([
        { title: 'A', counterparty: 'B' },
        { title: 'C', counterparty: 'D' },
      ]);
    });

    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'success',
        title: 'Vault Import Complete',
      })
    );
  });

  it('blocks import and warns when vault is locked', () => {
    mockIsLocked = true;
    renderDashboard();

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['[]'], 'backup.json', { type: 'application/json' });

    fireEvent.change(input, { target: { files: [file] } });

    expect(mockImportHolds).not.toHaveBeenCalled();
    expect(mockAddNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'warning',
        title: 'Vault Locked',
      })
    );
    expect(screen.getByText('Vault Locked')).toBeInTheDocument();
  });
});
