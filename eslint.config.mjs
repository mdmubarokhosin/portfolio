import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'

const eslintConfig = defineConfig([
    ...nextVitals,
    // Override default ignores of eslint-config-next.
    globalIgnores([
        // Default ignores of eslint-config-next:
        '.next/**',
        'out/**',
        'build/**',
        'next-env.d.ts',
    ]),
    {
        // The React Compiler-era hook rules flag a set of runtime-correct
        // patterns this app relies on: one-time localStorage hydration,
        // Firebase listener bookkeeping and canvas/rAF animation internals
        // (Globe, AnimatedBeam). They are deliberate, reviewed patterns —
        // downgraded to warnings so real regressions still stand out.
        rules: {
            'react-hooks/set-state-in-effect': 'warn',
            'react-hooks/purity': 'warn',
            'react-hooks/refs': 'warn',
            'react-hooks/immutability': 'warn',
        },
    },
])

export default eslintConfig
