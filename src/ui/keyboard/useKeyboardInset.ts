import { useEffect, useState } from 'react';

/**
 * How much of the bottom of the layout viewport an on-screen keyboard covers, in px.
 * Browsers that resize the page for the keyboard (`interactive-widget=resizes-content`)
 * report 0; iOS Safari overlays the keyboard, so bars pinned to the bottom use this to
 * stay above it.
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const update = () => {
      setInset(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}
