const express = require('express');
const router = express.Router();
const {
  getProducts, getAllProducts, getProductById,
  createProduct, updateProduct, deleteProduct, getCategories,
} = require('../controllers/productController');
const auth = require('../middleware/authMiddleware');
const { isAdminOrSeller, isAdmin } = require('../middleware/roleMiddleware');

router.get('/', getProducts);
router.get('/categories', getCategories);
router.get('/all', auth, isAdmin, getAllProducts);
router.get('/:id', getProductById);
router.post('/', auth, isAdminOrSeller, createProduct);
router.put('/:id', auth, isAdminOrSeller, updateProduct);
router.delete('/:id', auth, isAdminOrSeller, deleteProduct);

module.exports = router;
