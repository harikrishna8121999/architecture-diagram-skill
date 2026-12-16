import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ASSETS = path.join(SKILL_DIR, 'assets');
export const ICONS_DIR = path.join(ASSETS, 'icons');
export const THEMES_DIR = path.join(ASSETS, 'themes');
export const FONTS_DIR = path.join(ASSETS, 'fonts');
