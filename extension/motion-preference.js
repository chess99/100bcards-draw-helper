(() => {
  'use strict';

  const matchMedia = window.matchMedia;
  const fast = 'data-100bcards-helper-fast';
  const reducedMotion = '(prefers-reduced-motion: reduce)';
  const matches = Object.getOwnPropertyDescriptor(MediaQueryList.prototype, 'matches').get;

  window.matchMedia = function (query) {
    const result = matchMedia.call(this, query);
    if (result.media === reducedMotion) {
      Object.defineProperty(result, 'matches', {
        get() {
          return document.documentElement.hasAttribute(fast) || matches.call(this);
        },
      });
    }
    return result;
  };
})();
