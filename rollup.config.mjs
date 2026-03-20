import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import typescript from '@rollup/plugin-typescript';

export default [
  {
    input: 'src/background.ts',
    output: {
      file: 'dist/background.js',
      format: 'iife',
      name: 'background'
    },
    plugins: [resolve(), commonjs(), typescript()]
  },
  {
    input: 'src/popup.ts',
    output: {
      file: 'dist/popup.js',
      format: 'iife',
      name: 'popup'
    },
    plugins: [resolve(), commonjs(), typescript()]
  }
];
