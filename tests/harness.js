'use strict';

const assert = require('assert');

/**
 * Lightweight zero-dependency test runner for Node.js.
 */
function createSuite(suiteName) {
  const cases = [];

  function test(name, fn) {
    cases.push({ name, fn });
  }

  function approxEqual(actual, expected, tolerance = 1e-6, message = '') {
    const diff = Math.abs(actual - expected);
    assert.ok(
      diff <= tolerance,
      `${message ? message + ': ' : ''}expected ${actual} to be within ${tolerance} of ${expected} (diff=${diff})`
    );
  }

  function run() {
    let passed = 0;
    let failed = 0;
    console.log(`\n=== ${suiteName} ===`);
    for (const entry of cases) {
      try {
        entry.fn({ assert, approxEqual });
        passed += 1;
        console.log(`  [PASS] ${entry.name}`);
      } catch (err) {
        failed += 1;
        console.error(`  [FAIL] ${entry.name}`);
        console.error(`         ${err && err.stack ? err.stack.split('\n').slice(0, 3).join('\n         ') : err}`);
      }
    }
    console.log(`Summary (${suiteName}): ${passed} passed, ${failed} failed`);
    if (failed > 0) {
      process.exitCode = 1;
    }
    return { suiteName, passed, failed, total: cases.length };
  }

  return { test, run, assert, approxEqual };
}

module.exports = { createSuite, assert };
