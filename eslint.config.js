import js from '@eslint/js';
import typescriptPlugin from '@typescript-eslint/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';
import { globalIgnores } from 'eslint/config';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import sonarjs from 'eslint-plugin-sonarjs';
import eslintPluginUnusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';

const commonRules = {
    'prefer-const': 'error',
    'no-var': 'error',
    eqeqeq: 'error',
    'no-console': ['error', { allow: ['debug', 'info', 'warn', 'error', 'log'] }],
    complexity: ['error', 30],
    'sonarjs/cognitive-complexity': ['error', 30],
    'default-param-last': 'error',
    'no-duplicate-imports': ['error', { allowSeparateTypeImports: true }],
    'simple-import-sort/imports': 'error',
    'simple-import-sort/exports': 'error',
    'unused-imports/no-unused-imports': 'error',
};

const javascriptRules = {
    ...commonRules,
    'max-params': ['error', 4],
};

// Group order only. Step-down order inside each group is a review convention;
// never add public/private groups here.
const classMemberOrder = [
    'signature',
    ['static-field', 'static-initialization'],
    ['instance-field', 'abstract-field'],
    'constructor',
    'static-method',
    'method',
    ['get', 'set', 'accessor'],
];

const typeMemberOrder = ['signature', 'field', 'constructor', 'method'];

const typescriptRules = {
    ...commonRules,
    // TypeScript-specific strict rules
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-non-null-assertion': 'error',
    '@typescript-eslint/explicit-module-boundary-types': 'off', // Too many false positives for internal modules
    '@typescript-eslint/no-unnecessary-type-assertion': 'error',
    '@typescript-eslint/prefer-nullish-coalescing': 'error',
    '@typescript-eslint/prefer-optional-chain': 'error',
    '@typescript-eslint/prefer-readonly': 'error',
    '@typescript-eslint/return-await': 'error',
    '@typescript-eslint/promise-function-async': 'error',
    '@typescript-eslint/prefer-string-starts-ends-with': 'error',
    '@typescript-eslint/no-shadow': 'error',
    '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
    '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'separate-type-imports', disallowTypeAnnotations: false },
    ],
    '@typescript-eslint/no-import-type-side-effects': 'error',
    '@typescript-eslint/no-floating-promises': 'error',
    '@typescript-eslint/no-misused-promises': 'error',
    '@typescript-eslint/await-thenable': 'error',
    '@typescript-eslint/ban-ts-comment': 'error',
    '@typescript-eslint/no-unused-vars': 'off',
    'unused-imports/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    'no-unused-vars': 'off',
    '@typescript-eslint/max-params': ['error', { max: 4 }],
    '@typescript-eslint/member-ordering': [
        'error',
        {
            default: { memberTypes: classMemberOrder, order: 'as-written' },
            interfaces: { memberTypes: typeMemberOrder, order: 'as-written' },
            typeLiterals: { memberTypes: typeMemberOrder, order: 'as-written' },
        },
    ],
    '@typescript-eslint/adjacent-overload-signatures': 'error',
    // TypeScript already checks undefined identifiers.
    'no-undef': 'off',
};

export default [
    globalIgnores(['dist/**', 'coverage/**', 'test-results/**', 'playwright-report/**']),
    {
        linterOptions: {
            reportUnusedDisableDirectives: 'error',
            reportUnusedInlineConfigs: 'error',
        },
    },
    js.configs.recommended,
    // 1. Base configuration for JS files
    {
        files: ['**/*.{js,mjs,cjs}'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
        },
        plugins: {
            'simple-import-sort': simpleImportSort,
            sonarjs,
            'unused-imports': eslintPluginUnusedImports,
        },
        rules: javascriptRules,
    },
    // 2. TypeScript and React files - strict TypeScript rules
    {
        files: ['**/*.{ts,tsx}'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parser: typescriptParser,
            parserOptions: {
                project: './tsconfig.json',
                tsconfigRootDir: import.meta.dirname,
                ecmaFeatures: { jsx: true },
            },
        },
        plugins: {
            '@typescript-eslint': typescriptPlugin,
            'simple-import-sort': simpleImportSort,
            sonarjs,
            'unused-imports': eslintPluginUnusedImports,
        },
        rules: typescriptRules,
    },
    // 2.4. React components and pages may exceed the logic-module complexity budget.
    {
        files: ['src/**/*.tsx'],
        rules: {
            complexity: 'off',
            'sonarjs/cognitive-complexity': 'off',
        },
    },
    // 2.5. Relax some rules in test files (non-null-assertion and narrowing assertions for mocks, promise-returning)
    {
        files: ['e2e/**/*.ts', 'src/**/*.test.ts'],
        rules: {
            '@typescript-eslint/no-non-null-assertion': 'off',
            '@typescript-eslint/explicit-function-return-type': 'off',
            '@typescript-eslint/no-unnecessary-type-assertion': 'off',
            '@typescript-eslint/no-unsafe-type-assertion': 'off',
            '@typescript-eslint/promise-function-async': 'off',
            '@typescript-eslint/prefer-readonly': 'off',
        },
    },
    // 3. Browser globals (src, e2e tests)
    {
        files: ['src/**/*.{ts,tsx}', 'e2e/**/*.ts'],
        languageOptions: {
            globals: {
                ...globals.browser,
            },
        },
    },
    // 4. Vitest globals (unit tests)
    {
        files: ['src/**/*.test.ts'],
        languageOptions: {
            globals: {
                ...globals.node,
            },
        },
    },
    // 5. Node.js globals (scripts, configs, e2e tests)
    {
        files: ['scripts/**/*.{js,mjs,ts}', '*.config.{js,cjs,ts}', 'e2e/**/*.ts'],
        languageOptions: {
            globals: {
                ...globals.node,
            },
        },
    },
];
