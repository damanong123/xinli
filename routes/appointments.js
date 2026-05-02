const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, '..', 'data');

const dataFiles = {
  appointments: path.join(dataDir, 'appointments.json'),
  therapists: path.join(dataDir, 'therapists.json')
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

router.get('/:id', (req, res) => {
  try {
    const appointmentId = req.params.id;
    const userId = req.session.user.id;
    const userRole = req.session.user.role;
    
    const appointments = readData(dataFiles.appointments);
    let appointment = appointments.find(a => a.id === appointmentId);
    
    if (!appointment) {
      return res.status(404).json({ success: false, message: '预约不存在' });
    }
    
    if (userRole === 'user' && appointment.userId !== userId) {
      return res.status(403).json({ success: false, message: '权限不足' });
    }
    
    if (userRole === 'therapist' && appointment.therapistId !== userId) {
      return res.status(403).json({ success: false, message: '权限不足' });
    }
    
    res.json({
      success: true,
      appointment: appointment
    });
  } catch (error) {
    console.error('获取预约详情错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

module.exports = router;
