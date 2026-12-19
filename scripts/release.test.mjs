import { describe, expect, it } from 'vitest';

import {
    bumpVersion,
    calculateNextVersion,
    detectBump,
    parseCommitLog,
    parseConventionalCommit,
    renderChangelogEntry,
    updateChangelog,
} from './release.mjs';

describe('release versioning', () => {
    it('bumps patch, minor and major versions', () => {
        expect(bumpVersion('1.2.3', 'patch')).toBe('1.2.4');
        expect(bumpVersion('1.2.3', 'minor')).toBe('1.3.0');
        expect(bumpVersion('1.2.3', 'major')).toBe('2.0.0');
    });

    it('derives the bump from Conventional Commits', () => {
        const fix = parseConventionalCommit('a'.repeat(40), 'fix: repair plan totals');
        const feat = parseConventionalCommit('b'.repeat(40), 'feat(map): cluster pins');
        const breaking = parseConventionalCommit('c'.repeat(40), 'refactor!: drop v1 schema');
        const chore = parseConventionalCommit('d'.repeat(40), 'chore: tidy config');

        expect(detectBump([chore])).toBeNull();
        expect(detectBump([chore, fix])).toBe('patch');
        expect(detectBump([fix, feat])).toBe('minor');
        expect(detectBump([feat, breaking])).toBe('major');
    });

    it('detects breaking changes in commit bodies', () => {
        const commit = parseConventionalCommit(
            'e'.repeat(40),
            'feat: new route',
            'BREAKING CHANGE: old storage is gone'
        );
        expect(commit.breaking).toBe(true);
    });

    it('keeps the current version for the first release and validates later ones', () => {
        const commits = [parseConventionalCommit('a'.repeat(40), 'feat: add release process')];
        expect(calculateNextVersion('0.1.0', null, 'auto', commits)).toBe('0.1.0');
        expect(calculateNextVersion('0.1.0', 'v0.1.0', 'auto', commits)).toBe('0.2.0');
        expect(calculateNextVersion('0.1.0', 'v0.1.0', 'major', commits)).toBe('1.0.0');
        expect(() => calculateNextVersion('0.1.0', 'v0.1.0', 'auto', [])).toThrow(/No releasable/);
        expect(() => calculateNextVersion('0.2.0', 'v0.1.0', 'auto', commits)).toThrow(/does not match/);
    });

    it('parses git log records with fields and bodies', () => {
        const raw = `${'a'.repeat(40)}\x1ffeat(plan): add stop\x1fBody line\n\x1e${'b'.repeat(40)}\x1ffix: repair totals\x1f\x1e`;
        const commits = parseCommitLog(raw);
        expect(commits).toHaveLength(2);
        expect(commits[0]).toMatchObject({ type: 'feat', scope: 'plan', subject: 'add stop' });
        expect(commits[1]).toMatchObject({ type: 'fix', scope: null, subject: 'repair totals' });
    });
});

describe('changelog generation', () => {
    it('groups entries, skips noise and marks breaking changes', () => {
        const commits = [
            parseConventionalCommit('a'.repeat(40), 'feat: add offline map'),
            parseConventionalCommit('b'.repeat(40), 'fix(map): fix pin corners'),
            parseConventionalCommit('c'.repeat(40), 'chore: bump lockfile'),
            parseConventionalCommit('d'.repeat(40), 'feat!: new manifest'),
        ];
        const entry = renderChangelogEntry('1.1.0', '2026-12-19', commits);
        expect(entry).toContain('## [1.1.0] - 2026-12-19');
        expect(entry).toContain('### Breaking Changes\n\n- new manifest (ddddddd)');
        expect(entry).toContain('### Added\n\n- add offline map (aaaaaaa)');
        expect(entry).toContain('### Fixed\n\n- **map:** fix pin corners (bbbbbbb)');
        expect(entry).not.toContain('lockfile');
    });

    it('inserts new releases at the top and creates the header when missing', () => {
        const entry = '## [1.1.0] - 2026-12-19\n\n### Added\n\n- thing';
        const created = updateChangelog('', entry);
        expect(created.startsWith('# Changelog')).toBe(true);
        expect(created).toContain(entry);

        const updated = updateChangelog(created, '## [1.2.0] - 2026-12-20\n\n### Fixed\n\n- other');
        expect(updated.indexOf('## [1.2.0]')).toBeLessThan(updated.indexOf('## [1.1.0]'));
        expect(updated).toContain('# Changelog');
    });
});
