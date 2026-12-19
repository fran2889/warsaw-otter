#!/usr/bin/env node
/**
 * Cut a release from Conventional Commits.
 *
 * Usage: node scripts/release.mjs [auto|patch|minor|major] [--dry-run]
 *
 * - `auto` picks the next SemVer bump from commits since the last `v*` tag.
 * - When no tag exists yet, the current package.json version (0.1.0) is
 *   released as-is and the changelog is built from the full history.
 * - Updates package.json + package-lock.json, prepends CHANGELOG.md, commits
 *   `chore(release): vX.Y.Z` and creates the annotated tag `vX.Y.Z`.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const BUMP_CHOICES = new Set(['auto', 'patch', 'minor', 'major']);
const RELEASE_TRIGGER_TYPES = new Set(['feat', 'fix', 'perf', 'revert']);
const SKIPPED_CHANGELOG_TYPES = new Set(['chore', 'ci', 'build', 'test', 'style', 'docs', 'merge']);

const CHANGELOG_HEADER = `# Changelog

All notable changes to Warsaw Otter are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).`;

const SECTION_ORDER = ['breaking', 'added', 'changed', 'fixed', 'reverted', 'other'];
const SECTION_TITLES = {
    breaking: 'Breaking Changes',
    added: 'Added',
    changed: 'Changed',
    fixed: 'Fixed',
    reverted: 'Reverted',
    other: 'Other Changes',
};

function git(args) {
    return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

export function parseVersion(version) {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version).trim());
    if (!match) throw new Error(`Not a valid SemVer version: ${version}`);
    return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

export function bumpVersion(version, bump) {
    const { major, minor, patch } = parseVersion(version);
    if (bump === 'major') return `${major + 1}.0.0`;
    if (bump === 'minor') return `${major}.${minor + 1}.0`;
    if (bump === 'patch') return `${major}.${minor}.${patch + 1}`;
    throw new Error(`Unknown version bump: ${bump}`);
}

export function parseCommitLog(raw) {
    return raw
        .split('\x1e')
        .map(record => record.trim())
        .filter(Boolean)
        .map(record => {
            const [hash = '', subject = '', ...bodyParts] = record.split('\x1f');
            return parseConventionalCommit(hash.trim(), subject.trim(), bodyParts.join('\x1f').trim());
        });
}

export function parseConventionalCommit(hash, subject, body = '') {
    const match = /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s+(.+)$/.exec(subject);
    if (!match) {
        const type = /^Merge (?:pull request|branch|remote-tracking branch)\b/.test(subject) ? 'merge' : 'other';
        return { hash, type, scope: null, subject, breaking: false };
    }
    const [, type, scope, bang, message] = match;
    const breaking = Boolean(bang) || /(?:^|\n)BREAKING[ -]CHANGE:/.test(body);
    return {
        hash,
        type: type.toLowerCase(),
        scope: scope ?? null,
        subject: message.trim(),
        breaking,
    };
}

export function detectBump(commits) {
    if (commits.some(commit => commit.breaking)) return 'major';
    if (commits.some(commit => commit.type === 'feat')) return 'minor';
    if (commits.some(commit => RELEASE_TRIGGER_TYPES.has(commit.type) && commit.type !== 'feat')) return 'patch';
    return null;
}

export function calculateNextVersion(currentVersion, lastTag, bump, commits) {
    parseVersion(currentVersion);
    if (!lastTag) return currentVersion;
    if (lastTag !== `v${currentVersion}`) {
        throw new Error(
            `package.json version (${currentVersion}) does not match the latest tag (${lastTag}); let the release script own version bumps`
        );
    }
    const effectiveBump = bump === 'auto' ? detectBump(commits) : bump;
    if (!effectiveBump) {
        throw new Error(`No releasable Conventional Commits since ${lastTag}`);
    }
    return bumpVersion(currentVersion, effectiveBump);
}

function sectionFor(commit) {
    if (commit.breaking) return 'breaking';
    if (commit.type === 'feat') return 'added';
    if (commit.type === 'fix') return 'fixed';
    if (commit.type === 'perf' || commit.type === 'refactor') return 'changed';
    if (commit.type === 'revert') return 'reverted';
    if (commit.type === 'other') return 'other';
    if (SKIPPED_CHANGELOG_TYPES.has(commit.type)) return null;
    return 'other';
}

export function renderChangelogEntry(version, date, commits) {
    const groups = new Map(SECTION_ORDER.map(key => [key, []]));
    for (const commit of commits) {
        if (commit.scope === 'release') continue;
        const section = sectionFor(commit);
        if (!section) continue;
        const prefix = commit.scope ? `**${commit.scope}:** ` : '';
        const hash = commit.hash ? ` (${commit.hash.slice(0, 7)})` : '';
        groups.get(section).push(`- ${prefix}${commit.subject}${hash}`);
    }

    const parts = [`## [${version}] - ${date}`];
    for (const section of SECTION_ORDER) {
        const lines = groups.get(section);
        if (lines.length === 0) continue;
        parts.push(`### ${SECTION_TITLES[section]}\n\n${lines.join('\n')}`);
    }
    if (parts.length === 1) parts.push('### Other Changes\n\n- No user-facing changes.');
    return parts.join('\n\n');
}

export function updateChangelog(existing, entry) {
    const trimmed = (existing ?? '').trim();
    if (!trimmed) return `${CHANGELOG_HEADER}\n\n${entry}\n`;
    const marker = '## [';
    const index = trimmed.indexOf(marker);
    if (index === -1) return `${trimmed}\n\n${entry}\n`;
    return `${trimmed.slice(0, index).trimEnd()}\n\n${entry}\n\n${trimmed.slice(index).trimStart()}\n`;
}

function collectCommits(lastTag) {
    const range = lastTag ? `${lastTag}..HEAD` : 'HEAD';
    const raw = execFileSync('git', ['log', '--format=%H%x1f%s%x1f%b%x1e', range], { encoding: 'utf8' });
    return parseCommitLog(raw);
}

function main() {
    const args = process.argv.slice(2);
    const bump = args.find(arg => !arg.startsWith('--')) ?? 'auto';
    const dryRun = args.includes('--dry-run');
    if (!BUMP_CHOICES.has(bump)) {
        throw new Error(`Bump must be one of: ${[...BUMP_CHOICES].join(', ')}`);
    }

    const status = git(['status', '--porcelain']);
    if (status) throw new Error('Working tree is not clean; commit or stash changes before releasing');

    const pkgPath = join(process.cwd(), 'package.json');
    const lockPath = join(process.cwd(), 'package-lock.json');
    const changelogPath = join(process.cwd(), 'CHANGELOG.md');

    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    const currentVersion = pkg.version;
    parseVersion(currentVersion);

    const tags = git(['tag', '--list', 'v*', '--merged', 'HEAD', '--sort=-v:refname'])
        .split('\n')
        .map(tag => tag.trim())
        .filter(Boolean);
    const lastTag = tags[0] ?? null;
    const commits = collectCommits(lastTag);
    const nextVersion = calculateNextVersion(currentVersion, lastTag, bump, commits);
    const nextTag = `v${nextVersion}`;
    if (tags.includes(nextTag) || git(['tag', '--list', nextTag])) {
        throw new Error(`Tag ${nextTag} already exists`);
    }

    const existingChangelog = readIfExists(changelogPath);
    if (existingChangelog.split('\n').some(line => line.startsWith(`## [${nextVersion}]`))) {
        throw new Error(`CHANGELOG.md already has a section for ${nextVersion}`);
    }
    const today = new Date().toISOString().slice(0, 10);
    const entry = renderChangelogEntry(nextVersion, today, commits);

    if (dryRun) {
        console.log(`Next version: ${nextVersion}`);
        console.log(entry);
        return;
    }

    if (nextVersion !== currentVersion) {
        pkg.version = nextVersion;
        writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 4)}\n`);
        const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
        lock.version = nextVersion;
        if (lock.packages?.['']) lock.packages[''].version = nextVersion;
        writeFileSync(lockPath, `${JSON.stringify(lock, null, 4)}\n`);
    }
    writeFileSync(changelogPath, updateChangelog(existingChangelog, entry));
    // Keep the release commit clean for the repo's format:check gate.
    execFileSync('npx', ['prettier', '--write', pkgPath, lockPath, changelogPath], { stdio: 'ignore' });

    git(['add', 'package.json', 'package-lock.json', 'CHANGELOG.md']);
    git(['commit', '-m', `chore(release): ${nextTag}`]);
    git(['tag', '-a', nextTag, '-m', nextTag]);

    if (process.env.GITHUB_OUTPUT) {
        appendFileSync(process.env.GITHUB_OUTPUT, `version=${nextVersion}\n`);
    }
    console.log(`Released ${nextTag}`);
}

function readIfExists(path) {
    try {
        return readFileSync(path, 'utf8');
    } catch {
        return '';
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        main();
    } catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
    }
}
