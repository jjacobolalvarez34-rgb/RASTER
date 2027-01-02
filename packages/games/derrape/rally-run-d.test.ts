import { describe } from 'vitest';
import { checkStage } from './rally-run.ts';

describe('DAKART: el Rally 2027, corrido entero', () => { for (const n of [0, 3, 6, 9]) checkStage(n, 2027); });
