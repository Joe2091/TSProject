import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist', 'coverage']),
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true },
      ],
    },
  },
  {
    // Keeps parts swappable: business logic may not know about the web framework or
    // about any particular way of storing data.
    files: ['src/modules/*/*.service.ts', 'src/modules/*/*.repository.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['fastify', 'fastify-*', '@fastify/*', '**/*.routes.ts'],
              message: 'Business logic must not depend on the web framework.',
            },
            {
              group: ['**/*.repository.*.ts', '**/container.ts'],
              message:
                'Depend on the repository interface. The implementation is chosen in src/container.ts.',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
