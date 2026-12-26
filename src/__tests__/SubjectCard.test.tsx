import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SubjectCard } from '../components/subject/SubjectCard';
import type { SubjectMeta } from '../types';

const mockUseAuth = vi.fn(() => ({ isAdmin: false }));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('SubjectCard Component', () => {
  const mockSubject: SubjectMeta = {
    id: 'sub-math',
    slug: 'hsc-math-first-paper',
    name: 'Mathematics',
    description: 'Master core mathematical principles',
    icon: '📐',
    chapterCount: 5,
    access_mode: 'restricted',
  };

  beforeEach(() => {
    mockUseAuth.mockReturnValue({ isAdmin: false });
  });

  it('renders subject name, description, icon, and chapter count', () => {
    render(
      <MemoryRouter>
        <SubjectCard subject={mockSubject} />
      </MemoryRouter>
    );

    expect(screen.getByText('Mathematics')).toBeInTheDocument();
    expect(screen.getByText('Master core mathematical principles')).toBeInTheDocument();
    expect(screen.getByText('5 Chapters')).toBeInTheDocument();
    expect(screen.getByText('📐')).toBeInTheDocument();
    expect(screen.queryByText('Restricted')).not.toBeInTheDocument();
  });

  it('shows access mode badge to admins', () => {
    mockUseAuth.mockReturnValue({ isAdmin: true });
    render(
      <MemoryRouter>
        <SubjectCard subject={mockSubject} />
      </MemoryRouter>
    );

    expect(screen.getByText('Restricted')).toBeInTheDocument();
  });

  it('contains correct link to subject page', () => {
    render(
      <MemoryRouter>
        <SubjectCard subject={mockSubject} />
      </MemoryRouter>
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/subjects/hsc-math-first-paper');
  });
});
