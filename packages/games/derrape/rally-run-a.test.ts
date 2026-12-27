import { describe } from 'vitest';
import { checkStage } from './rally-run.ts';

describe('DAKART: el rally, corrido entero', () => { for (const n of [3, 6, 9, 12]) checkStage(n); });
