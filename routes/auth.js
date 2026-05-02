const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');

const dataDir = path.join(__dirname, '..', 'data');
const uploadsDir = path.join(__dirname, '..', 'uploads');

const dataFiles = {
  users: path.join(dataDir, 'users.json'),
  therapists: path.join(dataDir, 'therapists.json'),
  admins: path.join(dataDir, 'admins.json')
};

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

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = uuidv4() + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    cb(null, true);
  }
});

router.post('/register/user', (req, res) => {
  try {
    const { username, password, name, gender, age, phone } = req.body;
    
    if (!username || !password || !name || !phone) {
      return res.status(400).json({ success: false, message: '请填写所有必填字段' });
    }
    
    const phoneRegex = /^[0-9]+$/;
    if (!phoneRegex.test(phone)) {
      return res.status(400).json({ success: false, message: '手机号只能包含数字' });
    }
    
    const users = readData(dataFiles.users);
    const usernameExists = users.some(u => u.username === username);
    
    if (usernameExists) {
      return res.status(400).json({ success: false, message: '用户名已存在' });
    }
    
    const newUser = {
      id: uuidv4(),
      username,
      password,
      name,
      gender,
      age: parseInt(age) || 0,
      phone,
      role: 'user',
      createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    writeData(dataFiles.users, users);
    
    res.json({ 
      success: true, 
      message: '注册成功',
      user: {
        id: newUser.id,
        username: newUser.username,
        name: newUser.name,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error('用户注册错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/register/therapist', (req, res) => {
  upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'certificate', maxCount: 1 }
  ])(req, res, (multerError) => {
    if (multerError) {
      console.error('文件上传错误:', multerError);
      let errorMessage = '文件上传失败';
      
      if (multerError.code === 'LIMIT_FILE_SIZE') {
        errorMessage = '文件大小不能超过 5MB';
      } else if (multerError.code === 'LIMIT_UNEXPECTED_FILE') {
        errorMessage = '意外的文件字段';
      } else if (multerError.message) {
        errorMessage = multerError.message;
      }
      
      return res.status(400).json({ 
        success: false, 
        message: errorMessage 
      });
    }

    try {
      const { username, password, name, gender, age, phone, expertise, price, consultationMethod, bio } = req.body;
      
      if (!username || !password || !name || !phone || !expertise || !price || !consultationMethod) {
        return res.status(400).json({ success: false, message: '请填写所有必填字段' });
      }
      
      const phoneRegex = /^[0-9]+$/;
      if (!phoneRegex.test(phone)) {
        return res.status(400).json({ success: false, message: '手机号只能包含数字' });
      }
      
      const therapists = readData(dataFiles.therapists);
      const usernameExists = therapists.some(t => t.username === username);
      
      if (usernameExists) {
        return res.status(400).json({ success: false, message: '用户名已存在' });
      }
      
      const validExpertise = ['抑郁', '自闭', '人格分裂'];
      if (!validExpertise.includes(expertise)) {
        return res.status(400).json({ success: false, message: '无效的专业领域' });
      }
      
      const newTherapist = {
        id: uuidv4(),
        username,
        password,
        name,
        gender,
        age: parseInt(age) || 0,
        phone,
        expertise,
        price: parseFloat(price) || 0,
        consultationMethod,
        bio,
        photo: req.files && req.files.photo ? req.files.photo[0].filename : null,
        certificate: req.files && req.files.certificate ? req.files.certificate[0].filename : null,
        status: 'pending',
        salary: null,
        salaryAgreed: false,
        isActive: false,
        createdAt: new Date().toISOString(),
        availableTimeSlots: generateDefaultTimeSlots()
      };
      
      therapists.push(newTherapist);
      writeData(dataFiles.therapists, therapists);
      
      res.json({ 
        success: true, 
        message: '注册成功，等待管理员审核',
        therapist: {
          id: newTherapist.id,
          username: newTherapist.username,
          name: newTherapist.name,
          status: newTherapist.status
        }
      });
    } catch (error) {
      console.error('咨询师注册错误:', error);
      res.status(500).json({ 
        success: false, 
        message: error.message || '服务器错误，请稍后重试' 
      });
    }
  });
});

function generateDefaultTimeSlots() {
  const slots = [];
  const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const times = ['09:00-10:00', '10:00-11:00', '11:00-12:00', '14:00-15:00', '15:00-16:00', '16:00-17:00', '17:00-18:00'];
  
  days.forEach(day => {
    times.forEach(time => {
      slots.push({
        day,
        time,
        available: true
      });
    });
  });
  
  return slots;
}

router.post('/login', (req, res) => {
  try {
    const { username, password, role } = req.body;
    
    if (!username || !password || !role) {
      return res.status(400).json({ success: false, message: '请填写所有字段' });
    }
    
    let user = null;
    let userData = null;
    
    if (role === 'admin') {
      const admins = readData(dataFiles.admins);
      user = admins.find(a => a.username === username && a.password === password);
      if (user) {
        userData = {
          id: user.id,
          username: user.username,
          name: user.username,
          role: user.role
        };
      }
    } else if (role === 'user') {
      const users = readData(dataFiles.users);
      user = users.find(u => u.username === username && u.password === password);
      if (user) {
        userData = {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role
        };
      }
    } else if (role === 'therapist') {
      const therapists = readData(dataFiles.therapists);
      user = therapists.find(t => t.username === username && t.password === password);
      if (user) {
        userData = {
          id: user.id,
          username: user.username,
          name: user.name,
          role: 'therapist',
          status: user.status,
          salaryAgreed: user.salaryAgreed,
          isActive: user.isActive
        };
      }
    }
    
    if (!user) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }
    
    req.session.user = userData;
    
    res.json({
      success: true,
      message: '登录成功',
      user: userData
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ success: false, message: '退出失败' });
    }
    res.json({ success: true, message: '已退出登录' });
  });
});

router.get('/current-user', (req, res) => {
  if (req.session.user) {
    res.json({ success: true, user: req.session.user });
  } else {
    res.json({ success: false, message: '未登录' });
  }
});

module.exports = router;
