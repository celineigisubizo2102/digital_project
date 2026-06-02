const express = require('express');
const router = express.Router();
const {
  getCourses, getCourseById, createCourse, updateCourse,
  deleteCourse, enrollCourse, getMyEnrollments,
} = require('../controllers/courseController');
const auth = require('../middleware/authMiddleware');
const { isAdmin } = require('../middleware/roleMiddleware');

router.get('/', getCourses);
router.get('/my-enrollments', auth, getMyEnrollments);
router.get('/:id', getCourseById);
router.post('/', auth, isAdmin, createCourse);
router.put('/:id', auth, isAdmin, updateCourse);
router.delete('/:id', auth, isAdmin, deleteCourse);
router.post('/enroll', auth, enrollCourse);

module.exports = router;
