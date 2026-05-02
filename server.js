const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use(session({
  secret: 'psychological-counseling-secret-key',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
}));

const dataDir = path.join(__dirname, 'data');
const uploadsDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dataFiles = {
  users: path.join(dataDir, 'users.json'),
  therapists: path.join(dataDir, 'therapists.json'),
  appointments: path.join(dataDir, 'appointments.json'),
  salaryNegotiations: path.join(dataDir, 'salary-negotiations.json'),
  admins: path.join(dataDir, 'admins.json')
};

Object.values(dataFiles).forEach(file => {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify([]));
  }
});

const adminsFile = dataFiles.admins;
const adminsData = JSON.parse(fs.readFileSync(adminsFile, 'utf-8'));
if (adminsData.length === 0) {
  const defaultAdmin = {
    id: 'admin-1',
    username: 'admin',
    password: 'admin123',
    role: 'admin',
    createdAt: new Date().toISOString()
  };
  fs.writeFileSync(adminsFile, JSON.stringify([defaultAdmin], null, 2));
}

const readData = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (e) {
    return [];
  }
};

const writeData = (file, data) => {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
};

const authMiddleware = (req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({ success: false, message: '请先登录' });
  }
  next();
};

const adminMiddleware = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: '权限不足' });
  }
  next();
};

const therapistMiddleware = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== 'therapist') {
    return res.status(403).json({ success: false, message: '权限不足' });
  }
  next();
};

const userMiddleware = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== 'user') {
    return res.status(403).json({ success: false, message: '权限不足' });
  }
  next();
};

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const therapistRoutes = require('./routes/therapist');
const userRoutes = require('./routes/user');
const appointmentRoutes = require('./routes/appointments');

app.use('/api/auth', authRoutes);
app.use('/api/admin', authMiddleware, adminMiddleware, adminRoutes);
app.use('/api/therapist', authMiddleware, therapistMiddleware, therapistRoutes);
app.use('/api/user', authMiddleware, userMiddleware, userRoutes);
app.use('/api/appointments', authMiddleware, appointmentRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});

module.exports = { app, readData, writeData, dataFiles };
