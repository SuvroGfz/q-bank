import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../pages/HomePage';

vi.mock('../data', () => ({
  getOverallStats: vi.fn().mockResolvedValue({
    totalSubjects: 2,
    totalChapters: 9,
    totalQuestions: 42,
  }),
  getRecentSubjects: vi.fn().mockResolvedValue([
    {
      id: 'sub-1',
      slug: 'hsc-math-first-paper',
      name: 'Higher Mathematics',
      description: 'Algebra, calculus, and matrices',
      icon: '📐',
      order: 1,
      created_at: '2026-11-01T00:00:00Z',
    },
    {
      id: 'sub-2',
      slug: 'hsc-physics-first-paper',
      name: 'Physics',
      description: 'Vectors and mechanics',
      icon: '⚡',
      order: 2,
      created_at: '2026-11-02T00:00:00Z',
    },
  ]),
  getRecentQuestions: vi.fn().mockResolvedValue([
    {
      id: 'q-1',
      subchapter_id: 'sc-1',
      short_id: 101,
      order: 3,
      difficulty: 'medium',
      question_text: 'Find the resultant velocity of the boat.',
      answer_text: '5 m/s',
      solution_text: null,
      tags: ['vector'],
      artboard_data: null,
      created_at: '2026-11-10T00:00:00Z',
      subject_name: 'Physics',
      subject_slug: 'hsc-physics-first-paper',
      chapter_name: 'Vector',
      chapter_slug: 'vector',
      subchapter_name: 'River Boat',
      subchapter_slug: 'river-boat',
    },
  ]),
}));

describe('HomePage Component', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('renders dashboard heading, statistics, recent subjects, and recent question link', async () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { level: 1, name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByText('Total Subjects')).toBeInTheDocument();
    expect(screen.getByText('Curated Chapters')).toBeInTheDocument();
    expect(screen.getByText('Step-by-Step Questions')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(await screen.findByText('Higher Mathematics')).toBeInTheDocument();
    expect(screen.getByText('Physics', { selector: 'h3' })).toBeInTheDocument();

    const questionText = await screen.findByText('Find the resultant velocity of the boat.');
    expect(questionText.closest('a')).toHaveAttribute(
      'href',
      '/subjects/hsc-physics-first-paper/vector/river-boat/q/3'
    );
  });
});
