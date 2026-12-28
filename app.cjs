// CommonJS startup bridge for cPanel (Phusion Passenger).
// Avoids ERR_REQUIRE_ESM when package.json uses "type": "module".
'use strict';

import('./server.js').catch((err) => {
  console.error('Failed to start Ranga Alta server:', err);
  process.exit(1);
});
