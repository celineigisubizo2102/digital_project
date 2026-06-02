const { pool } = require('../config/db');

// GET /api/courses
exports.getCourses = async (req, res) => {
  const { category, search } = req.query;
  let sql = 'SELECT * FROM courses WHERE 1=1';
  const params = [];
  if (category) { sql += ' AND category = ?'; params.push(category); }
  if (search)   { sql += ' AND (title LIKE ? OR description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
  sql += ' ORDER BY enrolled_count DESC';
  try {
    const [rows] = await pool.query(sql, params);
    res.json(rows.map(parseCourse));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/courses/my-enrollments
exports.getMyEnrollments = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT e.*, c.title, c.category, c.duration, c.price, c.description,
              c.instructor, c.thumbnail, c.enrolled_count, c.created_at AS course_created_at
       FROM enrollments e
       JOIN courses c ON c.course_id = e.course_id
       WHERE e.user_id = ?`,
      [req.user.user_id]
    );
    // Shape to match frontend expectation: { course_id: { _id, title, ... } }
    const shaped = rows.map((r) => ({
      enrollment_id: r.enrollment_id,
      enrolled_at: r.enrolled_at,
      progress: r.progress,
      completed: r.completed,
      course_id: {
        _id: r.course_id,
        course_id: r.course_id,
        title: r.title,
        category: r.category,
        duration: r.duration,
        price: r.price,
        description: r.description,
        instructor: r.instructor,
        thumbnail: r.thumbnail,
        enrolledCount: r.enrolled_count,
      },
    }));
    res.json(shaped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/courses/:id
exports.getCourseById = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM courses WHERE course_id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Course not found.' });
    res.json(parseCourse(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/courses  (admin)
exports.createCourse = async (req, res) => {
  const { title, category, duration, price, description, instructor, thumbnail, video_url } = req.body;
  if (!title || !category) return res.status(400).json({ error: 'Title and category are required.' });
  try {
    const [result] = await pool.query(
      `INSERT INTO courses (title, category, duration, price, description, instructor, thumbnail, video_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, category, duration || '', price || 0, description || '', instructor || '', thumbnail || '', video_url || '']
    );
    res.status(201).json({ message: 'Course created.', course_id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/courses/:id  (admin)
exports.updateCourse = async (req, res) => {
  const { title, category, duration, price, description, instructor } = req.body;
  try {
    const [result] = await pool.query(
      'UPDATE courses SET title=?, category=?, duration=?, price=?, description=?, instructor=? WHERE course_id=?',
      [title, category, duration, price, description, instructor, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: 'Course not found.' });
    res.json({ message: 'Course updated.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/courses/:id  (admin)
exports.deleteCourse = async (req, res) => {
  try {
    await pool.query('DELETE FROM courses WHERE course_id = ?', [req.params.id]);
    res.json({ message: 'Course deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/courses/enroll
exports.enrollCourse = async (req, res) => {
  const { course_id } = req.body;
  try {
    const [courses] = await pool.query('SELECT course_id FROM courses WHERE course_id = ?', [course_id]);
    if (!courses.length) return res.status(404).json({ error: 'Course not found.' });

    const [existing] = await pool.query(
      'SELECT enrollment_id FROM enrollments WHERE user_id = ? AND course_id = ?',
      [req.user.user_id, course_id]
    );
    if (existing.length) return res.status(409).json({ error: 'Already enrolled.' });

    const [result] = await pool.query(
      'INSERT INTO enrollments (user_id, course_id) VALUES (?, ?)',
      [req.user.user_id, course_id]
    );
    await pool.query('UPDATE courses SET enrolled_count = enrolled_count + 1 WHERE course_id = ?', [course_id]);

    res.status(201).json({ message: 'Enrolled successfully.', enrollment_id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

function parseCourse(c) {
  return { ...c, _id: c.course_id, enrolledCount: c.enrolled_count };
}
