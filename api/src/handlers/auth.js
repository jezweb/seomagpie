/**
 * Authentication handlers
 */

import { createJWT } from '../middleware.js';

/**
 * Register new user
 * POST /api/auth/register
 */
export async function register(request, env) {
  try {
    const { email, password, name } = await request.json();

    if (!email || !password) {
      return jsonResponse({ error: 'Email and password required' }, 400);
    }

    // Check if user exists
    const existing = await env.DB.prepare(
      'SELECT id FROM users WHERE email = ?'
    ).bind(email.toLowerCase()).first();

    if (existing) {
      return jsonResponse({ error: 'Email already registered' }, 400);
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user
    const result = await env.DB.prepare(
      'INSERT INTO users (email, password_hash, name, created_at) VALUES (?, ?, ?, ?)'
    ).bind(email.toLowerCase(), passwordHash, name || '', new Date().toISOString()).run();

    const userId = result.meta.last_row_id;

    // Create JWT
    const token = await createJWT(
      { sub: userId, email: email.toLowerCase() },
      env.JWT_SECRET
    );

    return jsonResponse({
      token,
      user: { id: userId, email, name }
    }, 201);

  } catch (error) {
    console.error('Register error:', error);
    return jsonResponse({ error: 'Registration failed' }, 500);
  }
}

/**
 * Login user
 * POST /api/auth/login
 */
export async function login(request, env) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return jsonResponse({ error: 'Email and password required' }, 400);
    }

    // Find user
    const user = await env.DB.prepare(
      'SELECT id, email, name, password_hash FROM users WHERE email = ?'
    ).bind(email.toLowerCase()).first();

    if (!user) {
      return jsonResponse({ error: 'Invalid credentials' }, 401);
    }

    // Verify password
    const valid = await verifyPassword(password, user.password_hash);

    if (!valid) {
      return jsonResponse({ error: 'Invalid credentials' }, 401);
    }

    // Create JWT
    const token = await createJWT(
      { sub: user.id, email: user.email },
      env.JWT_SECRET
    );

    return jsonResponse({
      token,
      user: { id: user.id, email: user.email, name: user.name }
    });

  } catch (error) {
    console.error('Login error:', error);
    return jsonResponse({ error: 'Login failed' }, 500);
  }
}

/**
 * Hash password using PBKDF2
 */
async function hashPassword(password) {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );

  // Combine salt and hash
  const combined = new Uint8Array(salt.length + hash.byteLength);
  combined.set(salt);
  combined.set(new Uint8Array(hash), salt.length);

  return btoa(String.fromCharCode(...combined));
}

/**
 * Verify password
 */
async function verifyPassword(password, stored) {
  const encoder = new TextEncoder();
  const combined = Uint8Array.from(atob(stored), c => c.charCodeAt(0));

  const salt = combined.slice(0, 16);
  const storedHash = combined.slice(16);

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );

  const hashArray = new Uint8Array(hash);

  // Constant-time comparison
  if (hashArray.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < hashArray.length; i++) {
    diff |= hashArray[i] ^ storedHash[i];
  }
  return diff === 0;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
