import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HoldCard } from '../HoldCard';
import type { Hold } from '@/lib/types';

describe('HoldCard', () => {
  it('renders hold details and recurring badge when isRecurring is true', () => {
    const hold: Hold = {
      id: 'h-rec',
      userId: 'u-1',
      title: 'Quarterly Tax Filing',
      category: 'government',
      counterparty: 'IRS',
      startDate: new Date(),
      expectedResolutionDays: 30,
      status: 'pending',
      notes: '',
      attachments: [],
      followUps: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      isRecurring: true,
      recurrenceInterval: 'quarterly',
    };

    render(
      <MemoryRouter>
        <HoldCard hold={hold} />
      </MemoryRouter>
    );

    expect(screen.getByText('Quarterly Tax Filing')).toBeInTheDocument();
    expect(screen.getByText('quarterly')).toBeInTheDocument();
  });
});
