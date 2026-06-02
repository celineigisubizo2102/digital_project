const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  return res.status(403).json({ error: 'Admin access required.' });
};

const isSeller = (req, res, next) => {
  if (req.user && (req.user.role === 'seller' || req.user.role === 'admin')) return next();
  return res.status(403).json({ error: 'Seller access required.' });
};

const isAdminOrSeller = (req, res, next) => {
  if (req.user && ['admin', 'seller'].includes(req.user.role)) return next();
  return res.status(403).json({ error: 'Access denied.' });
};

module.exports = { isAdmin, isSeller, isAdminOrSeller };
