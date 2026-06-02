import { useState, useEffect } from 'react';
import './App.css';

const API_URL = 'http://localhost:5000/api';

function App() {
  const [page, setPage] = useState('home');
  const [user, setUser] = useState(null);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [courses, setCourses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(false);

  // Auth forms
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    role: 'customer'
  });

  // Product form (for sellers)
  const [productForm, setProductForm] = useState({
    name: '',
    price: '',
    category: '',
    description: '',
    stock: '',
    tags: '',
    images: ''
  });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchUserProfile(token);
    }
    fetchProducts();
    fetchCourses();
  }, []);

  const fetchUserProfile = async (token) => {
    try {
      const res = await fetch(`${API_URL}/users/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.user) {
        setUser(data.user);
        fetchCart(token);
      }
    } catch (err) {
      console.error('Profile fetch error:', err);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch(`${API_URL}/products`);
      const data = await res.json();
      setProducts(data.products || []);
    } catch (err) {
      console.error('Products fetch error:', err);
    }
  };

  const fetchCourses = async () => {
    try {
      const res = await fetch(`${API_URL}/courses`);
      const data = await res.json();
      setCourses(data.courses || []);
    } catch (err) {
      console.error('Courses fetch error:', err);
    }
  };

  const fetchCart = async (token) => {
    try {
      const res = await fetch(`${API_URL}/cart`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setCart(data.items || []);
    } catch (err) {
      console.error('Cart fetch error:', err);
    }
  };

  const fetchOrders = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`${API_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err) {
      console.error('Orders fetch error:', err);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm)
      });
      const data = await res.json();
      if (data.token) {
        localStorage.setItem('token', data.token);
        setUser(data.user);
        fetchCart(data.token);
        setPage('home');
        setAuthForm({ name: '', email: '', password: '', phone: '', address: '', role: 'customer' });
      } else {
        alert(data.error || 'Authentication failed');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
    setLoading(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setCart([]);
    setPage('home');
  };

  const addToCart = async (productId) => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Please login first');
      setPage('auth');
      return;
    }
    try {
      const res = await fetch(`${API_URL}/cart/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ productId, quantity: 1 })
      });
      const data = await res.json();
      if (data.cart) {
        fetchCart(token);
        alert('Added to cart!');
      }
    } catch (err) {
      alert('Error adding to cart');
    }
  };

  const removeFromCart = async (productId) => {
    const token = localStorage.getItem('token');
    try {
      await fetch(`${API_URL}/cart/remove/${productId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchCart(token);
    } catch (err) {
      console.error('Remove from cart error:', err);
    }
  };

  const createProduct = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    setLoading(true);
    try {
      const payload = {
        ...productForm,
        tags: productForm.tags.split(',').map(t => t.trim()),
        images: productForm.images.split(',').map(i => i.trim())
      };
      const res = await fetch(`${API_URL}/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.product) {
        alert('Product created successfully!');
        fetchProducts();
        setProductForm({ name: '', price: '', category: '', description: '', stock: '', tags: '', images: '' });
        setPage('home');
      } else {
        alert(data.error || 'Failed to create product');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
    setLoading(false);
  };

  const placeOrder = async () => {
    const token = localStorage.getItem('token');
    if (cart.length === 0) {
      alert('Cart is empty');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          shippingAddress: user?.address || 'Kigali, Rwanda',
          paymentMethod: 'MoMo'
        })
      });
      const data = await res.json();
      if (data.order) {
        alert(`Order placed! Order #${data.order.order_number}`);
        fetchCart(token);
        setPage('orders');
        fetchOrders();
      } else {
        alert(data.error || 'Order failed');
      }
    } catch (err) {
      alert('Error: ' + err.message);
    }
    setLoading(false);
  };

  const filteredProducts = products.filter(p => {
    const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        p.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchCategory = category === 'all' || p.category === category;
    return matchSearch && matchCategory;
  });

  const categories = ['all', ...new Set(products.map(p => p.category))];

  // ========== RENDER COMPONENTS ==========

  const Navbar = () => (
    <nav className="navbar">
      <div className="nav-container">
        <div className="nav-left">
          <div className="logo" onClick={() => setPage('home')}>
            <img src="/logo.png" alt="DigitalAxis" className="logo-img" />
            <span>DigitalAxis</span>
          </div>
          <div className="search-bar">
            <input
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button>🔍</button>
          </div>
        </div>
        <div className="nav-right">
          <button onClick={() => setPage('home')}>Home</button>
          <button onClick={() => setPage('courses')}>IT Training</button>
          <button onClick={() => setPage('ai')}>SMART BIZ AI</button>
          {user ? (
            <>
              <button onClick={() => setPage('cart')}>🛒 Cart ({cart.length})</button>
              <button onClick={() => setPage('orders')}>Orders</button>
              {user.role === 'seller' && (
                <button onClick={() => setPage('addProduct')}>+ Add Product</button>
              )}
              <button onClick={() => setPage('profile')}>👤 {user.name}</button>
              <button onClick={handleLogout} className="btn-logout">Logout</button>
            </>
          ) : (
            <button onClick={() => setPage('auth')} className="btn-login">Login / Register</button>
          )}
        </div>
      </div>
    </nav>
  );

  const HomePage = () => (
    <div className="home-page">
      <div className="hero-banner">
        <h2>Welcome to DigitalAxis - Rwanda's Premier E-commerce Platform</h2>
        <p>Shop Electronics, Fashion, IT Training & More | Powered by SMART BIZ AI</p>
      </div>

      <div className="category-filter">
        {categories.map(cat => (
          <button
            key={cat}
            className={category === cat ? 'active' : ''}
            onClick={() => setCategory(cat)}
          >
            {cat.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="products-grid">
        {filteredProducts.map(product => (
          <div key={product._id} className="product-card">
            <div className="product-image">
              {product.images && product.images[0] ? (
                <img src={product.images[0]} alt={product.name} />
              ) : (
                <div className="no-image">📦</div>
              )}
            </div>
            <div className="product-info">
              <h3>{product.name}</h3>
              <p className="category">{product.category}</p>
              <p className="price">{product.price.toLocaleString()} RWF</p>
              <p className="stock">Stock: {product.stock}</p>
              <div className="rating">⭐ {product.average_rating || 0} ({product.sold_count || 0} sold)</div>
              <div className="product-actions">
                <button onClick={() => { setSelectedProduct(product); setPage('productDetail'); }}>
                  View Details
                </button>
                <button onClick={() => addToCart(product._id)} className="btn-cart">
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const ProductDetailPage = () => {
    if (!selectedProduct) return <div>Product not found</div>;
    return (
      <div className="product-detail">
        <button onClick={() => setPage('home')} className="back-btn">← Back</button>
        <div className="detail-container">
          <div className="detail-images">
            {selectedProduct.images && selectedProduct.images.length > 0 ? (
              selectedProduct.images.map((img, idx) => (
                <img key={idx} src={img} alt={selectedProduct.name} />
              ))
            ) : (
              <div className="no-image-large">📦 No Image</div>
            )}
          </div>
          <div className="detail-info">
            <h1>{selectedProduct.name}</h1>
            <p className="detail-category">Category: {selectedProduct.category}</p>
            <p className="detail-price">{selectedProduct.price.toLocaleString()} RWF</p>
            <div className="detail-rating">⭐ {selectedProduct.average_rating || 0} | {selectedProduct.sold_count || 0} sold</div>
            <p className="detail-stock">Available: {selectedProduct.stock} units</p>
            <p className="detail-description">{selectedProduct.description}</p>
            {selectedProduct.tags && selectedProduct.tags.length > 0 && (
              <div className="tags">
                {selectedProduct.tags.map((tag, idx) => (
                  <span key={idx} className="tag">{tag}</span>
                ))}
              </div>
            )}
            <button onClick={() => addToCart(selectedProduct._id)} className="btn-add-large">
              Add to Cart
            </button>
          </div>
        </div>
      </div>
    );
  };

  const CartPage = () => {
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    return (
      <div className="cart-page">
        <h2>Shopping Cart</h2>
        {cart.length === 0 ? (
          <p className="empty-cart">Your cart is empty</p>
        ) : (
          <>
            <div className="cart-items">
              {cart.map(item => (
                <div key={item.product_id} className="cart-item">
                  <div className="cart-item-info">
                    <h3>{item.name}</h3>
                    <p>Price: {item.price.toLocaleString()} RWF</p>
                    <p>Quantity: {item.quantity}</p>
                    <p className="subtotal">Subtotal: {(item.price * item.quantity).toLocaleString()} RWF</p>
                  </div>
                  <button onClick={() => removeFromCart(item.product_id)} className="btn-remove">
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div className="cart-summary">
              <h3>Total: {total.toLocaleString()} RWF</h3>
              <button onClick={placeOrder} disabled={loading} className="btn-checkout">
                {loading ? 'Processing...' : 'Checkout'}
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  const OrdersPage = () => {
    useEffect(() => {
      if (user) fetchOrders();
    }, []);

    return (
      <div className="orders-page">
        <h2>My Orders</h2>
        {orders.length === 0 ? (
          <p>No orders yet</p>
        ) : (
          <div className="orders-list">
            {orders.map(order => (
              <div key={order._id} className="order-card">
                <h3>Order #{order.order_number}</h3>
                <p>Status: <span className={`status-${order.status}`}>{order.status}</span></p>
                <p>Total: {order.total_amount.toLocaleString()} RWF</p>
                <p>Payment: {order.payment_method}</p>
                <p>Date: {new Date(order.created_at).toLocaleDateString()}</p>
                {order.tracking_number && <p>Tracking: {order.tracking_number}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const CoursesPage = () => (
    <div className="courses-page">
      <h2>IT Training Courses</h2>
      <div className="courses-grid">
        {courses.map(course => (
          <div key={course._id} className="course-card">
            {course.thumbnail && <img src={course.thumbnail} alt={course.title} />}
            <h3>{course.title}</h3>
            <p className="course-category">{course.category}</p>
            <p className="course-instructor">Instructor: {course.instructor}</p>
            <p className="course-duration">Duration: {course.duration}</p>
            <p className="course-price">{course.price.toLocaleString()} RWF</p>
            <p className="enrolled">{course.enrolled_count} students enrolled</p>
            <button className="btn-enroll">Enroll Now</button>
          </div>
        ))}
      </div>
    </div>
  );

  const AIPage = () => {
    const [aiQuery, setAiQuery] = useState('');
    const [aiResponse, setAiResponse] = useState('');

    const handleAIQuery = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        alert('Please login to use SMART BIZ AI');
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/ai/query`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ message: aiQuery })
        });
        const data = await res.json();
        setAiResponse(data.response || 'No response');
      } catch (err) {
        setAiResponse('Error: ' + err.message);
      }
      setLoading(false);
    };

    return (
      <div className="ai-page">
        <h2>🤖 SMART BIZ AI Assistant</h2>
        <p>Ask me anything about products, business insights, or get recommendations!</p>
        <div className="ai-chat">
          <textarea
            value={aiQuery}
            onChange={(e) => setAiQuery(e.target.value)}
            placeholder="Type your question here..."
            rows="4"
          />
          <button onClick={handleAIQuery} disabled={loading}>
            {loading ? 'Thinking...' : 'Ask AI'}
          </button>
          {aiResponse && (
            <div className="ai-response">
              <h3>AI Response:</h3>
              <p>{aiResponse}</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  const AuthPage = () => (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-logo">
          <img src="/logo.png" alt="DigitalAxis" className="auth-logo-img" />
          <span>DigitalAxis</span>
        </div>
        <h2>{authMode === 'login' ? 'Welcome Back' : 'Create Account'}</h2>
        <p className="auth-subtitle">
          {authMode === 'login' ? 'Login to continue shopping' : 'Join Rwanda\'s Premier E-commerce Platform'}
        </p>
        
        <form onSubmit={handleAuth}>
          {authMode === 'register' && (
            <>
              <input
                type="text"
                placeholder="Full Name"
                value={authForm.name}
                onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                required
              />
              <input
                type="tel"
                placeholder="Phone Number"
                value={authForm.phone}
                onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })}
              />
              <input
                type="text"
                placeholder="Address"
                value={authForm.address}
                onChange={(e) => setAuthForm({ ...authForm, address: e.target.value })}
              />
              <div className="role-selector">
                <label className="role-label">Select Account Type:</label>
                <div className="role-buttons">
                  <button
                    type="button"
                    className={authForm.role === 'customer' ? 'role-btn active' : 'role-btn'}
                    onClick={() => setAuthForm({ ...authForm, role: 'customer' })}
                  >
                    <span className="role-icon">🛍️</span>
                    <span className="role-text">Customer</span>
                  </button>
                  <button
                    type="button"
                    className={authForm.role === 'seller' ? 'role-btn active' : 'role-btn'}
                    onClick={() => setAuthForm({ ...authForm, role: 'seller' })}
                  >
                    <span className="role-icon">🏪</span>
                    <span className="role-text">Seller</span>
                  </button>
                </div>
              </div>
            </>
          )}
          <input
            type="email"
            placeholder="Email Address"
            value={authForm.email}
            onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={authForm.password}
            onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
            required
          />
          <button type="submit" disabled={loading} className="auth-submit-btn">
            {loading ? 'Processing...' : (authMode === 'login' ? 'Login' : 'Register')}
          </button>
        </form>
        <p className="auth-toggle">
          {authMode === 'login' ? "Don't have an account? " : "Already have an account? "}
          <span onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>
            {authMode === 'login' ? 'Register' : 'Login'}
          </span>
        </p>
      </div>
    </div>
  );

  const AddProductPage = () => (
    <div className="add-product-page">
      <h2>Add New Product</h2>
      <form onSubmit={createProduct} className="product-form">
        <input
          type="text"
          placeholder="Product Name"
          value={productForm.name}
          onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
          required
        />
        <input
          type="number"
          placeholder="Price (RWF)"
          value={productForm.price}
          onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
          required
        />
        <input
          type="text"
          placeholder="Category"
          value={productForm.category}
          onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
          required
        />
        <textarea
          placeholder="Description"
          value={productForm.description}
          onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
          required
          rows="4"
        />
        <input
          type="number"
          placeholder="Stock Quantity"
          value={productForm.stock}
          onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
          required
        />
        <input
          type="text"
          placeholder="Tags (comma separated)"
          value={productForm.tags}
          onChange={(e) => setProductForm({ ...productForm, tags: e.target.value })}
        />
        <input
          type="text"
          placeholder="Image URLs (comma separated)"
          value={productForm.images}
          onChange={(e) => setProductForm({ ...productForm, images: e.target.value })}
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Creating...' : 'Create Product'}
        </button>
      </form>
    </div>
  );

  const ProfilePage = () => (
    <div className="profile-page">
      <h2>My Profile</h2>
      <div className="profile-info">
        <p><strong>Name:</strong> {user?.name}</p>
        <p><strong>Email:</strong> {user?.email}</p>
        <p><strong>Phone:</strong> {user?.phone}</p>
        <p><strong>Address:</strong> {user?.address}</p>
        <p><strong>Role:</strong> {user?.role}</p>
        <p><strong>Status:</strong> {user?.is_active ? 'Active' : 'Inactive'}</p>
      </div>
    </div>
  );

  // ========== MAIN RENDER ==========
  return (
    <div className="app">
      <Navbar />
      <main className="main-content">
        {page === 'home' && <HomePage />}
        {page === 'productDetail' && <ProductDetailPage />}
        {page === 'cart' && <CartPage />}
        {page === 'orders' && <OrdersPage />}
        {page === 'courses' && <CoursesPage />}
        {page === 'ai' && <AIPage />}
        {page === 'auth' && <AuthPage />}
        {page === 'addProduct' && <AddProductPage />}
        {page === 'profile' && <ProfilePage />}
      </main>
      <footer className="footer">
        <p>&copy; 2024 DigitalAxis by IGISUBIZO FASHION LTD | Rwanda's Premier E-commerce Platform</p>
      </footer>
    </div>
  );
}

export default App;
