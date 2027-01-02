import { describe } from 'vitest';
import { checkStage } from './rally-run.ts';

describe('DAKART: el Rally 2027, corrido entero', () => { for (const n of [1, 4, 7]) checkStage(n, 2027); });
