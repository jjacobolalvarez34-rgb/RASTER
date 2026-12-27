import { describe } from 'vitest';
import { checkStage } from './rally-run.ts';

describe('DAKART: el rally, corrido entero', () => { for (const n of [5, 8, 11, 1, 2]) checkStage(n); });
