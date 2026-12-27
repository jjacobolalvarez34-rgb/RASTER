import { describe } from 'vitest';
import { checkStage } from './rally-run.ts';

describe('DAKART: el rally, corrido entero', () => { for (const n of [4, 7, 10, 13]) checkStage(n); });
