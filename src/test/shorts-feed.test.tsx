import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ShortsFeed } from '@/components/shorts/ShortsFeed';
import type { ShortVideo } from '@/types';
import { requestMediaPause } from '@/lib/media-focus';

const items: ShortVideo[] = [
  { id: 'one', creatorId: 'reporter', title: 'पहिला Short', caption: '', videoPath: 'reporter/one.mp4', videoUrl: 'https://example.org/one.mp4', status: 'approved', views: 0, createdAt: '2026-12-02T00:00:00Z' },
  { id: 'two', creatorId: 'reporter', title: 'दुसरा Short', caption: '', videoPath: 'reporter/two.mp4', videoUrl: 'https://example.org/two.mp4', status: 'approved', views: 0, createdAt: '2026-12-02T00:01:00Z' },
];

beforeEach(() => {
  Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: vi.fn().mockResolvedValue(undefined) });
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: vi.fn() });
  Object.defineProperty(HTMLDivElement.prototype, 'scrollTo', { configurable: true, value: vi.fn() });
});
afterEach(cleanup);

it('moves to the next vertical Short with the down control', () => {
  render(<ShortsFeed items={items} />);
  expect(screen.getByRole('region', { name: 'Short 1: पहिला Short' })).toHaveAttribute('aria-current', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'पुढील Short' }));
  expect(screen.getByRole('region', { name: 'Short 2: दुसरा Short' })).toHaveAttribute('aria-current', 'true');
  expect(screen.getByRole('button', { name: 'पुढील Short' })).toBeDisabled();
});

it('pauses the visible Short when news narration starts', () => {
  render(<ShortsFeed items={items} />);
  const video = screen.getByLabelText('पहिला Short') as HTMLVideoElement;
  const pause = vi.spyOn(video, 'pause');
  act(() => requestMediaPause());
  expect(pause).toHaveBeenCalled();
});

it('shows an empty state instead of a broken player when no Short is approved', () => {
  render(<ShortsFeed items={[]} />);
  expect(screen.getByText('लवकरच नवे Shorts')).toBeInTheDocument();
  expect(document.querySelector('video')).toBeNull();
});
