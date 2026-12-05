'use strict';
// Error type for problems that stop the run (exit code 2).

class UsageError extends Error {}

module.exports = { UsageError };
