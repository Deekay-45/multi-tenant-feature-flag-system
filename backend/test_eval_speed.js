const cache = require('./cache');

console.log('=== Performance Benchmarking: In-Memory Feature Flag Cache ===');

// 1. Seed cache
const orgId = 1;
const flagKey = 'speed_test_flag_active';
cache.setFlag(orgId, flagKey, true);

// Verify lookup works
const initialCheck = cache.getFlag(orgId, flagKey);
console.log(`Initial status check for '${flagKey}': ${initialCheck ? 'ENABLED' : 'DISABLED'}`);

// 2. Perform 10,000 evaluations
const iterations = 10000;
console.log(`Running ${iterations.toLocaleString()} evaluations...`);

const startTime = process.hrtime.bigint();

for (let i = 0; i < iterations; i++) {
  const result = cache.getFlag(orgId, flagKey);
  // Do a dummy operation to prevent engine optimizing loop away
  if (result !== true) {
    console.error('Cache evaluation error!');
    process.exit(1);
  }
}

const endTime = process.hrtime.bigint();
const totalTimeNs = endTime - startTime;
const totalTimeMs = Number(totalTimeNs) / 1e6;
const avgTimeMs = totalTimeMs / iterations;

console.log('\nResults:');
console.log(`- Total Time for ${iterations.toLocaleString()} checks: ${totalTimeMs.toFixed(4)} ms`);
console.log(`- Average Evaluation Time per check: ${(avgTimeMs * 1000).toFixed(4)} microseconds (${avgTimeMs.toFixed(6)} ms)`);

if (avgTimeMs < 1.0) {
  console.log('\n🟢 SUCCESS: Feature flag evaluations are sub-millisecond! (addressing "do this faster")');
  process.exit(0);
} else {
  console.log('\n🔴 FAILURE: Feature flag evaluations took longer than 1ms.');
  process.exit(1);
}
