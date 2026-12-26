// SPDX-License-Identifier: MPL-2.0
import { fileURLToPath } from 'node:url';
export default {
  devIndicators: false,
  poweredByHeader: false,
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
};
