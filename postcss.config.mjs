/** Tailwind v4 подключается одним плагином PostCSS; отдельного tailwind.config тут нет —
 *  токены живут в CSS (`src/app/globals.css` + `src/styles/themes/*.css`). */
const config = {
  plugins: { '@tailwindcss/postcss': {} },
};
export default config;
