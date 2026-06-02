const { pool } = require('../config/db');

// GET /api/admin/dashboard
exports.getDashboard = async (req, res) => {
  try {
    const [[{ totalUsers }]]   = await pool.query("SELECT COUNT(*) AS totalUsers   FROM users WHERE role = 'customer'");
    const [[{ totalSellers }]] = await pool.query("SELECT COUNT(*) AS totalSellers FROM users WHERE role = 'seller'");
    const [[{ totalProducts }]]= await pool.query('SELECT COUNT(*) AS totalProducts FROM products');
    const [[{ totalOrders }]]  = await pool.query('SELECT COUNT(*) AS totalOrders  FROM orders');
    const [[{ totalRevenue }]] = await pool.query("SELECT COALESCE(SUM(amount),0) AS totalRevenue FROM payments WHERE status='completed'");

    const [recentOrders] = await pool.query(
      `SELECT o.order_id, o.order_number, o.total_amount, o.status, o.created_at,
              u.name AS user_name
       FROM orders o JOIN users u ON u.user_id = o.user_id
       ORDER BY o.created_at DESC LIMIT 5`
    );

    const [topProducts] = await pool.query(
      'SELECT product_id, name, category, price, sold_count FROM products ORDER BY sold_count DESC LIMIT 5'
    );

    // Monthly revenue — last 6 months
    const [monthlyRevenue] = await pool.query(
      `SELECT YEAR(created_at) AS year, MONTH(created_at) AS month,
              SUM(amount) AS revenue, COUNT(*) AS orders
       FROM payments
       WHERE status = 'completed'
         AND created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
       GROUP BY YEAR(created_at), MONTH(created_at)
       ORDER BY year, month`
    );

    res.json({
      stats: {
        totalUsers, totalSellers, totalProducts, totalOrders,
        totalRevenue: parseFloat(totalRevenue),
      },
      recentOrders,
      topProducts,
      monthlyRevenue,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/admin/analytics
exports.getAnalytics = async (req, res) => {
  try {
    const [ordersByStatus] = await pool.query(
      'SELECT status AS _id, COUNT(*) AS count FROM orders GROUP BY status'
    );

    const [salesByCategory] = await pool.query(
      `SELECT p.category AS _id,
              SUM(oi.price * oi.quantity) AS totalSales,
              SUM(oi.quantity) AS count
       FROM order_items oi
       JOIN products p ON p.product_id = oi.product_id
       GROUP BY p.category
       ORDER BY totalSales DESC`
    );

    res.json({ ordersByStatus, salesByCategory });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
