import { describe, expect, it } from 'vitest';

import { APP_VERSION } from './version';

describe('version', () => {
    it('exposes the semantic version from package.json', () => {
        expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    });
});
