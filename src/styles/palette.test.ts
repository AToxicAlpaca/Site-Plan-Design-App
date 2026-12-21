/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { C } from './palette';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

const tokenName = (key: string) => key.replace(/([a-z])([A-Z0-9])/g, '$1-$2').replace(/([0-9])([A-Z])/g, '$1-$2').toLowerCase();

describe('palette', () => {
  it.each(Object.entries(C))('%s matches the style guide token', (key, value) => {
    const m = css.match(new RegExp(`--color-${tokenName(key)}:\\s*(#[0-9a-f]{6})`, 'i'));
    expect(m, `--color-${tokenName(key)} missing from tokens.css`).not.toBeNull();
    expect(m![1].toLowerCase()).toBe(value);
  });
});
