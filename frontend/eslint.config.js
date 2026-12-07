import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Quitar campos de un objeto con «...resto» no cuenta como variable sin usar: RegisterPage lo hace para
      // no enviar al servidor la confirmación de la contraseña.
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
      // Sin HTML crudo (CAL-06, docs/adr/0010). React escapa todo el texto que muestra, y dangerouslySetInnerHTML
      // se lo salta: con texto de un usuario ahí, un atacante podría ejecutar código y leer el token de la sesión.
      'no-restricted-syntax': ['error', {
        selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
        message: 'No uses dangerouslySetInnerHTML: abre la puerta a un XSS (docs/adr/0010).',
      }],
    },
  },
])
