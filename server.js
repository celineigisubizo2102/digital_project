const express   = require('express');
const cors      = require('cors');
const dotenv    = require('dotenv');
const http      = require('http');
const socketIo  = require('socket.io');
const path      = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const { initDB } = require('../config/db');

const app    = express();
const server = http.createServer(app);
const io     = socketIo(server, {
  cors: { origin: 'http://localhost:5173', methods: ['GET', 'POST'] },
});

// Middleware
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Socket.io — real-time chat
io.on('connection', (socket) => {
  console.log('🔌 Client connected:', socket.id);

  socket.on('join', (userId) => {
    socket.join(String(userId));
  });

  socket.on('sendMessage', (data) => {
    io.to(String(data.receiver_id)).emit('newMessage', data);
  });

  socket.on('disconnect', () => {
    console.log('🔌 Client disconnected:', socket.id);
  });
});

// Routes
app.use('/api/auth',     require('../routes/authRoutes'));
app.use('/api/products', require('../routes/productRoutes'));
app.use('/api/cart',     require('../routes/cartRoutes'));
app.use('/api/orders',   require('../routes/orderRoutes'));
app.use('/api/payments', require('../routes/paymentRoutes'));
app.use('/api/users',    require('../routes/userRoutes'));
app.use('/api/courses',  require('../routes/courseRoutes'));
app.use('/api/chat',     require('../routes/chatRoutes'));
app.use('/api/ai',       require('../routes/aiRoutes'));
app.use('/api/admin',    require('../routes/adminRoutes'));

app.get('/', (req, res) => res.json({ message: '🚀 DigitalAxis API is running (MySQL).' }));
app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));

const PORT = process.env.PORT || 5000;

const start = async () => {
  await initDB();
  server.listen(PORT, () => {
    console.log(` DigitalAxis Server running on http://localhost:${PORT}`);
  });
};

start();
