import commonjs from '@rollup/plugin-commonjs';
import { nodeResolve } from '@rollup/plugin-node-resolve';

const actions = ['discord-release'];

export default actions.map((action) => ({
  input: `${action}/src/index.js`,
  output: {
    esModule: true,
    file: `${action}/dist/index.js`,
    format: 'es',
  },
  plugins: [commonjs(), nodeResolve({ preferBuiltins: true })],
}));
