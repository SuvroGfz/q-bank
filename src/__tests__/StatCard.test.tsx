import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Users } from 'lucide-react';
import { StatCard } from '../components/ui/StatCard';

describe('StatCard', () => {
  it('renders value and subtext when not loading', () => {
    render(
      <StatCard
        label="Total Users"
        value={11}
        subtext="2 admins"
        icon={Users}
      />
    );

    expect(screen.getByText('Total Users')).toBeInTheDocument();
    expect(screen.getByText('11')).toBeInTheDocument();
    expect(screen.getByText('2 admins')).toBeInTheDocument();
  });

  it('renders loading skeleton instead of zero value and subtext while loading', () => {
    const { container } = render(
      <StatCard
        label="Total Users"
        value={0}
        subtext="0 admins"
        icon={Users}
        loading
      />
    );

    expect(screen.getByText('Total Users')).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    expect(screen.queryByText('0 admins')).not.toBeInTheDocument();
    expect(screen.getByText('Loading Total Users')).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThanOrEqual(2);
  });
});
