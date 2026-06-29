const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { initDb, dbRun, dbGet, dbAll } = require('./db');
const cache = require('./cache');

const app = express();
const PORT = process.env.PORT || 8000;
const JWT_SECRET = 'jwt_super_secret_flag_key_123!';

// Middleware
app.use(cors());
app.use(express.json());

// Serve frontend static applications
app.use('/super-admin', express.static(path.join(__dirname, '../frontend/super-admin')));
app.use('/org-admin', express.static(path.join(__dirname, '../frontend/org-admin')));
app.use('/user', express.static(path.join(__dirname, '../frontend/user')));

// Direct root redirects to End User app as default
app.get('/', (req, res) => {
  res.redirect('/user');
});

// Authentication Middleware
function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Access token missing' });
  }

  const token = authHeader.split(' ')[1];
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = decoded;
    next();
  });
}

function requireSuperAdmin(req, res, next) {
  if (req.user && req.user.role === 'super_admin') {
    next();
  } else {
    res.status(403).json({ error: 'Super Admin access required' });
  }
}

function requireOrgAdmin(req, res, next) {
  if (req.user && req.user.role === 'org_admin') {
    next();
  } else {
    res.status(403).json({ error: 'Organization Admin access required' });
  }
}

// ---------------- API ROUTES ----------------

// 1. Super Admin Static Login
app.post('/api/auth/super-login', (req, res) => {
  const { username, password } = req.body;
  
  // Static Credentials check
  if (username === 'admin' && password === 'admin123') {
    const token = jwt.sign({ username, role: 'super_admin' }, JWT_SECRET, { expiresIn: '24h' });
    return res.json({ token, role: 'super_admin', username });
  }
  
  res.status(401).json({ error: 'Invalid Super Admin credentials' });
});

// 2. Org Admin Signup
app.post('/api/auth/signup', async (req, res) => {
  const { username, password, organization_id } = req.body;

  if (!username || !password || !organization_id) {
    return res.status(400).json({ error: 'Username, password, and organization selection are required' });
  }

  try {
    // Check if organization exists
    const org = await dbGet('SELECT id FROM organizations WHERE id = ?', [organization_id]);
    if (!org) {
      return res.status(400).json({ error: 'Selected organization does not exist' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    
    await dbRun(
      'INSERT INTO users (username, password_hash, role, organization_id) VALUES (?, ?, ?, ?)',
      [username.trim(), passwordHash, 'org_admin', organization_id]
    );

    res.status(201).json({ success: true, message: 'Admin account created successfully' });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed: users.username')) {
      return res.status(400).json({ error: 'Username is already taken' });
    }
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 3. Org Admin Login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const user = await dbGet('SELECT * FROM users WHERE username = ?', [username.trim()]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const passwordMatch = bcrypt.compareSync(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, organization_id: user.organization_id },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      role: user.role,
      username: user.username,
      organization_id: user.organization_id
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 4. Create Organization (Super Admin Only)
app.post('/api/organizations', authenticateJWT, requireSuperAdmin, async (req, res) => {
  const { name } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Organization name is required' });
  }

  try {
    const result = await dbRun('INSERT INTO organizations (name) VALUES (?)', [name.trim()]);
    res.status(201).json({ id: result.id, name: name.trim() });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed: organizations.name')) {
      return res.status(400).json({ error: 'Organization name already exists' });
    }
    console.error('Create organization error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 5. List Organizations (Public so signup can populate, Super Admin can manage)
app.get('/api/organizations', async (req, res) => {
  try {
    const orgs = await dbAll(`
      SELECT o.id, o.name, o.created_at, 
             (SELECT COUNT(*) FROM feature_flags f WHERE f.organization_id = o.id) as flag_count,
             (SELECT COUNT(*) FROM users u WHERE u.organization_id = o.id AND u.role = 'org_admin') as admin_count
      FROM organizations o
      ORDER BY o.name ASC
    `);
    res.json(orgs);
  } catch (error) {
    console.error('List organizations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 6. List Feature Flags (Org Admin Only)
app.get('/api/flags', authenticateJWT, requireOrgAdmin, async (req, res) => {
  const orgId = req.user.organization_id;

  try {
    const flags = await dbAll(
      'SELECT id, key, description, is_enabled, created_at FROM feature_flags WHERE organization_id = ? ORDER BY key ASC',
      [orgId]
    );
    res.json(flags.map(f => ({ ...f, is_enabled: f.is_enabled === 1 })));
  } catch (error) {
    console.error('List flags error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 7. Create Feature Flag (Org Admin Only)
app.post('/api/flags', authenticateJWT, requireOrgAdmin, async (req, res) => {
  const orgId = req.user.organization_id;
  const { key, description, is_enabled } = req.body;

  if (!key || !key.trim()) {
    return res.status(400).json({ error: 'Feature flag key is required' });
  }

  // Basic validation of flag key (e.g. alphanumeric/underscores/dashes)
  const keyRegex = /^[a-zA-Z0-9_-]+$/;
  if (!keyRegex.test(key)) {
    return res.status(400).json({ error: 'Flag key must contain only letters, numbers, underscores, and dashes' });
  }

  const enabledVal = is_enabled ? 1 : 0;

  try {
    const result = await dbRun(
      'INSERT INTO feature_flags (key, description, is_enabled, organization_id) VALUES (?, ?, ?, ?)',
      [key.trim(), description || '', enabledVal, orgId]
    );

    // Update in-memory cache
    cache.setFlag(orgId, key, enabledVal === 1);

    res.status(201).json({
      id: result.id,
      key: key.trim(),
      description,
      is_enabled: enabledVal === 1
    });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed: feature_flags.organization_id, feature_flags.key')) {
      return res.status(400).json({ error: `Feature flag key '${key}' already exists in your organization` });
    }
    console.error('Create flag error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 8. Update Feature Flag (Org Admin Only)
app.put('/api/flags/:id', authenticateJWT, requireOrgAdmin, async (req, res) => {
  const orgId = req.user.organization_id;
  const flagId = req.params.id;
  const { key, description, is_enabled } = req.body;

  if (!key || !key.trim()) {
    return res.status(400).json({ error: 'Feature flag key is required' });
  }

  const keyRegex = /^[a-zA-Z0-9_-]+$/;
  if (!keyRegex.test(key)) {
    return res.status(400).json({ error: 'Flag key must contain only letters, numbers, underscores, and dashes' });
  }

  const enabledVal = is_enabled ? 1 : 0;

  try {
    // Check if the flag belongs to this organization
    const flag = await dbGet('SELECT * FROM feature_flags WHERE id = ? AND organization_id = ?', [flagId, orgId]);
    if (!flag) {
      return res.status(404).json({ error: 'Feature flag not found in your organization' });
    }

    const oldKey = flag.key;

    await dbRun(
      'UPDATE feature_flags SET key = ?, description = ?, is_enabled = ? WHERE id = ?',
      [key.trim(), description || '', enabledVal, flagId]
    );

    // Sync in-memory cache
    if (oldKey !== key.trim()) {
      cache.deleteFlag(orgId, oldKey);
    }
    cache.setFlag(orgId, key.trim(), enabledVal === 1);

    res.json({
      id: parseInt(flagId),
      key: key.trim(),
      description,
      is_enabled: enabledVal === 1
    });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed: feature_flags.organization_id, feature_flags.key')) {
      return res.status(400).json({ error: `Feature flag key '${key}' already exists in your organization` });
    }
    console.error('Update flag error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 9. Delete Feature Flag (Org Admin Only)
app.delete('/api/flags/:id', authenticateJWT, requireOrgAdmin, async (req, res) => {
  const orgId = req.user.organization_id;
  const flagId = req.params.id;

  try {
    const flag = await dbGet('SELECT * FROM feature_flags WHERE id = ? AND organization_id = ?', [flagId, orgId]);
    if (!flag) {
      return res.status(404).json({ error: 'Feature flag not found in your organization' });
    }

    await dbRun('DELETE FROM feature_flags WHERE id = ?', [flagId]);

    // Update Cache
    cache.deleteFlag(orgId, flag.key);

    res.json({ success: true, message: 'Feature flag deleted successfully' });
  } catch (error) {
    console.error('Delete flag error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 10. Instant Flag Evaluation (Public API) - High Performance Cache Check
app.get('/api/flags/check', (req, res) => {
  const startTime = process.hrtime.bigint(); // High resolution timer start

  const { organization_id, key } = req.query;

  if (!organization_id || !key) {
    return res.status(400).json({ error: 'Both organization_id and key parameters are required' });
  }

  // In-memory cache lookup
  const isEnabled = cache.getFlag(organization_id, key);

  const endTime = process.hrtime.bigint(); // High resolution timer end
  
  // Calculate evaluation time in milliseconds (with microsecond precision)
  const evaluationTimeMs = Number(endTime - startTime) / 1e6;

  res.json({
    organization_id: parseInt(organization_id),
    key: key.trim(),
    enabled: isEnabled,
    evaluationTimeMs: parseFloat(evaluationTimeMs.toFixed(4)) // Format to 4 decimal places
  });
});

// Start Express Server
const server = app.listen(PORT, async () => {
  try {
    console.log('[Server] Initializing database...');
    await initDb();
    
    console.log('[Server] Loading cache...');
    await cache.loadCache();

    console.log(`[Server] Multi-tenant feature flag management backend running on port ${PORT}`);
  } catch (error) {
    console.error('[Server] Critical initialization failure:', error);
    process.exit(1);
  }
});

module.exports = { app, server };
