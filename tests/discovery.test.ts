import { describe, it, expect } from 'vitest';
import { escapeLikePattern } from '@astrivo/core';

describe('Discovery search helpers', () => {
  it('escapes LIKE wildcards so search terms match literally', () => {
    expect(escapeLikePattern('100%_done\\')).toBe('100\\%\\_done\\\\');
    expect(escapeLikePattern('Study Circle')).toBe('Study Circle');
  });
});
