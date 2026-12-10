import { describe, expect, it } from 'vitest';
import { autosize } from './autosize';

function field(scrollHeight: number) {
  const element = document.createElement('textarea');
  Object.defineProperty(element, 'scrollHeight', { value: scrollHeight });
  return element;
}

describe('autosize', () => {
  it('sets the height to fit the text where the browser does not', () => {
    const element = field(57);
    autosize(element, false);
    expect(element.style.height).toBe('57px');
  });

  it('leaves the field alone where the browser sizes it by itself (13.3)', () => {
    const element = field(57);
    autosize(element, true);
    expect(element.style.height).toBe('');
  });

  it('does nothing without a field', () => {
    expect(() => {
      autosize(null, false);
    }).not.toThrow();
  });
});
