import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Sign in first.' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Session expired. Sign in again.' });
  }
}

/** Owner can always pass. */
export const allow = (...roles) => (req, res, next) =>
  req.user && (req.user.role === 'owner' || roles.includes(req.user.role))
    ? next()
    : res.status(403).json({ error: 'Your role cannot do this.' });

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
