// Catches mistakes that only show at run time: names that were never declared, switch cases and keys that can never be reached.
// It is not a style guide. CI runs it (tests.yml, job "lint"); by hand:
//   npx --yes eslint@10.16.0 -c tools/eslint.config.mjs src 3d tools sw.js
const names = s => Object.fromEntries(s.split(/\s+/).filter(Boolean).map(k => [k, 'readonly']));
const page = names(`window document self top parent localStorage sessionStorage navigator location history screen performance console crypto caches
  setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame queueMicrotask structuredClone fetch
  addEventListener removeEventListener dispatchEvent matchMedia getComputedStyle alert confirm innerWidth innerHeight devicePixelRatio visualViewport
  URL URLSearchParams Blob File FileReader Image Audio AudioContext Path2D OffscreenCanvas DOMParser CSS TextEncoder TextDecoder btoa atob
  Event CustomEvent KeyboardEvent MouseEvent PointerEvent Element HTMLElement Node ResizeObserver MutationObserver IntersectionObserver
  AbortController AbortSignal Request Response clients registration skipWaiting WebGL2RenderingContext`);
// names the files in src/ share with each other once tools/build.js puts them on one page
const shared = names('UIC ICONS SPRITES RICONS GameAds DICE_MODELS3D');
const node = names('module require process global Buffer __dirname __filename exports setImmediate');
export default [
  { ignores: ['3d/g3d.js', '**/node_modules/**'] },
  { linterOptions: { reportUnusedDisableDirectives: false } },
  {
    files: ['**/*.js'], languageOptions: { ecmaVersion: 2025, sourceType: 'script', globals: { ...page, ...shared, ...node } },
    rules: { 'no-undef': 'error', 'no-duplicate-case': 'error', 'no-dupe-keys': 'error', 'no-dupe-else-if': 'error', 'no-unreachable': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'no-unsafe-negation': 'error', 'no-unsafe-optional-chaining': 'error', 'valid-typeof': 'error', 'use-isnan': 'error', 'no-self-assign': 'error', 'no-constant-binary-expression': 'error' },
  },
];
