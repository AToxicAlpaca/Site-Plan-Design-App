/**
 * Arbalest token colours for code that can't use the CSS variables: Leaflet layers, the canvas
 * export and the printable report. Each value must match `--color-<name>` in tokens.css, which is
 * copied from the style guide; palette.test.ts checks that they do.
 */
export const C = {
  neutral0: '#ffffff',
  neutral50: '#f2f2f2',
  neutral200: '#d6d6d6',
  neutral300: '#a3a3a3',
  neutral400: '#8a8a8a',
  neutral600: '#5c5c5c',
  neutral700: '#3a3a3a',
  neutral900: '#141414',
  neutral950: '#0b0b0b',
  neutral1000: '#000000',
  statusDarkCaution: '#f2a900',
  statusDarkWarning: '#ff453a',
  statusDarkInfo: '#4fc3f7',
  statusLightCaution: '#8a5a00',
  statusLightWarning: '#c62828',
  statusLightInfo: '#0a5fc2',
  data1SkyBlue: '#56b4e9',
  data2Orange: '#e69f00',
  data3BluishGreen: '#009e73',
  data4ReddishPurple: '#cc79a7',
  data6Yellow: '#f0e442',
  dataVermillion: '#d55e00',
} as const;

/** Map and export ink. The map always sits on imagery, so it uses the dark-background status colours (APP-01). */
export const INK = {
  plain: C.neutral0,
  warning: C.statusDarkWarning,
  caution: C.statusDarkCaution,
  /** Selected and advisory: cyan (APP-01). */
  selected: C.statusDarkInfo,
  halo: C.neutral1000,
  fill: C.neutral950,
} as const;
