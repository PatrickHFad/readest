import { afterEach, describe, expect, it, vi } from 'vitest';
import { markPopupPress, recentPopupPress } from '@/utils/popupPress';

describe('popupPress', () => {
  afterEach(() => vi.useRealTimers());

  it('counts a tap on the selection menu as recent only for a moment', () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    expect(recentPopupPress()).toBe(false);
    markPopupPress();
    vi.setSystemTime(10_500);
    expect(recentPopupPress()).toBe(true);
    vi.setSystemTime(11_200);
    expect(recentPopupPress()).toBe(false);
  });
});
