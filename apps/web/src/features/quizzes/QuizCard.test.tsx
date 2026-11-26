import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getTopicBySlug } from '@osonfan/shared';
import { useProgressStore } from '@/stores/progressStore';
import { QuizCard } from './QuizCard';

const topic = getTopicBySlug('konus')!; // "Asosining radiusi 3 sm ..." -> correct: "5 sm"

describe('QuizCard', () => {
  it('confirms a correct answer, scores 100% and stores XP locally', async () => {
    useProgressStore.setState({ attempts: [], favorites: [] });
    const user = userEvent.setup();
    render(<QuizCard topic={topic} seed={1} />);
    await user.click(screen.getByRole('radio', { name: /5 sm/ }));
    await user.click(screen.getByRole('button', { name: 'Tekshirish' }));
    expect(screen.getByText('Barakalla! Javobingiz to‘g‘ri.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Natijani ko‘rish' }));
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('+30 XP')).toBeInTheDocument();
    expect(useProgressStore.getState().attempts[0]).toMatchObject({ topicSlug: 'konus', scorePercent: 100, xp: 30 });
  });

  it('marks a wrong answer, reveals the correct one and offers review', async () => {
    useProgressStore.setState({ attempts: [], favorites: [] });
    const user = userEvent.setup();
    render(<QuizCard topic={topic} seed={1} />);
    await user.click(screen.getByRole('radio', { name: /12 sm/ }));
    await user.click(screen.getByRole('button', { name: 'Tekshirish' }));
    expect(screen.getByText('Noto‘g‘ri. 3D modelga yana bir bor e’tibor bering!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Natijani ko‘rish' }));
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText(/To‘g‘ri javob: 5 sm/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Qayta urinish/ }));
    expect(screen.getByRole('button', { name: 'Tekshirish' })).toBeDisabled();
  });

  it('does not always put the correct answer first', () => {
    const firstOptions = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const { unmount } = render(<QuizCard topic={topic} seed={seed} />);
      firstOptions.add(screen.getAllByRole('radio')[0].textContent ?? '');
      unmount();
    }
    expect(firstOptions.size).toBeGreaterThan(1);
  });
});
