const { dbAll } = require('./db');

// In-memory key-value cache
// Key format: "orgId:flagKey"
// Value: boolean (true/false)
const cache = new Map();

/**
 * Generate a cache key
 * @param {number|string} orgId 
 * @param {string} key 
 */
function makeKey(orgId, key) {
  return `${orgId}:${key.trim()}`;
}

/**
 * Load all flags from DB to initialize the cache
 */
async function loadCache() {
  try {
    const flags = await dbAll('SELECT organization_id, key, is_enabled FROM feature_flags');
    cache.clear();
    for (const flag of flags) {
      const cacheKey = makeKey(flag.organization_id, flag.key);
      cache.set(cacheKey, flag.is_enabled === 1);
    }
    console.log(`[Cache] Loaded ${cache.size} feature flags into memory.`);
  } catch (error) {
    console.error('[Cache] Failed to load feature flags from database:', error);
  }
}

/**
 * Set a feature flag value in cache
 */
function setFlag(orgId, key, isEnabled) {
  const cacheKey = makeKey(orgId, key);
  cache.set(cacheKey, !!isEnabled);
}

/**
 * Delete a feature flag from cache
 */
function deleteFlag(orgId, key) {
  const cacheKey = makeKey(orgId, key);
  cache.delete(cacheKey);
}

/**
 * Get a feature flag value from cache (instant evaluation)
 */
function getFlag(orgId, key) {
  const cacheKey = makeKey(orgId, key);
  return cache.has(cacheKey) ? cache.get(cacheKey) : false;
}

module.exports = {
  loadCache,
  setFlag,
  deleteFlag,
  getFlag
};
