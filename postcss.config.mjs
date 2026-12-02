/** PostCSS config for the eden-modern storefront.
 *
 * - postcss-global-data: loads the breakpoint variables from
 *   app/breakpoints.css and makes them available in every stylesheet
 *   (including CSS Modules). Must run BEFORE postcss-custom-media.
 * - postcss-custom-media: lets stylesheets use the breakpoint
 *   variables inside @media conditions (plain CSS var() cannot be
 *   used there - the CSS spec does not allow it). Use them like:
 *     @media (--breakpoint-md) { ... }
 *   There are exactly three breakpoints (sm / md / lg); see
 *   app/breakpoints.css. Do not introduce a new hardcoded
 *   breakpoint value - add it there first.
 * - autoprefixer: vendor prefixes (what Next.js includes by default;
 *   kept here because a custom config replaces it).
 */
export default {
  plugins: {
    '@csstools/postcss-global-data': {
      files: ['./app/breakpoints.css'],
    },
    'postcss-custom-media': {},
    autoprefixer: {},
  },
};
