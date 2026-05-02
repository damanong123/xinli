const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const dataDir = path.join(__dirname, '..', 'data');

const dataFiles = {
  therapists: path.join(dataDir, 'therapists.json'),
  appointments: path.join(dataDir, 'appointments.json')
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

router.get('/therapists', (req, res) => {
  try {
    const therapists = readData(dataFiles.therapists);
    const activeTherapists = therapists.filter(t => t.status === 'approved' && t.isActive);
    
    const therapistsWithoutPassword = activeTherapists.map(t => {
      const { password, certificate, salary, salaryAgreed, ...therapistWithoutPassword } = t;
      return therapistWithoutPassword;
    });
    
    res.json({
      success: true,
      therapists: therapistsWithoutPassword
    });
  } catch (error) {
    console.error('获取咨询师列表错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/therapists/expertise/:expertise', (req, res) => {
  try {
    const expertise = req.params.expertise;
    const validExpertise = ['抑郁', '自闭', '人格分裂'];
    
    if (!validExpertise.includes(expertise)) {
      return res.status(400).json({ success: false, message: '无效的专业领域' });
    }
    
    const therapists = readData(dataFiles.therapists);
    const filteredTherapists = therapists.filter(
      t => t.status === 'approved' && t.isActive && t.expertise === expertise
    );
    
    const therapistsWithoutPassword = filteredTherapists.map(t => {
      const { password, certificate, salary, salaryAgreed, ...therapistWithoutPassword } = t;
      return therapistWithoutPassword;
    });
    
    res.json({
      success: true,
      therapists: therapistsWithoutPassword
    });
  } catch (error) {
    console.error('按专业领域获取咨询师错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/therapists/:id', (req, res) => {
  try {
    const therapistId = req.params.id;
    const therapists = readData(dataFiles.therapists);
    const therapist = therapists.find(t => t.id === therapistId);
    
    if (!therapist) {
      return res.status(404).json({ success: false, message: '咨询师不存在' });
    }
    
    if (therapist.status !== 'approved' || !therapist.isActive) {
      return res.status(403).json({ success: false, message: '该咨询师暂不接诊' });
    }
    
    const { password, certificate, salary, salaryAgreed, ...therapistWithoutPassword } = therapist;
    
    res.json({
      success: true,
      therapist: therapistWithoutPassword
    });
  } catch (error) {
    console.error('获取咨询师详情错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/therapists/:id/available-slots', (req, res) => {
  try {
    const therapistId = req.params.id;
    const therapists = readData(dataFiles.therapists);
    const therapist = therapists.find(t => t.id === therapistId);
    
    if (!therapist) {
      return res.status(404).json({ success: false, message: '咨询师不存在' });
    }
    
    if (therapist.status !== 'approved' || !therapist.isActive) {
      return res.status(403).json({ success: false, message: '该咨询师暂不接诊' });
    }
    
    const availableSlots = therapist.availableTimeSlots ? 
      therapist.availableTimeSlots.filter(slot => slot.available) : [];
    
    res.json({
      success: true,
      availableSlots: availableSlots
    });
  } catch (error) {
    console.error('获取咨询师空闲时间错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/appointments/create', (req, res) => {
  try {
    const userId = req.session.user.id;
    const { therapistId, day, time, description } = req.body;
    
    if (!therapistId || !day || !time) {
      return res.status(400).json({ success: false, message: '请填写所有必填字段' });
    }
    
    const therapists = readData(dataFiles.therapists);
    const therapistIndex = therapists.findIndex(t => t.id === therapistId);
    
    if (therapistIndex === -1) {
      return res.status(404).json({ success: false, message: '咨询师不存在' });
    }
    
    if (therapists[therapistIndex].status !== 'approved' || !therapists[therapistIndex].isActive) {
      return res.status(403).json({ success: false, message: '该咨询师暂不接诊' });
    }
    
    const slotIndex = therapists[therapistIndex].availableTimeSlots.findIndex(
      slot => slot.day === day && slot.time === time
    );
    
    if (slotIndex === -1 || !therapists[therapistIndex].availableTimeSlots[slotIndex].available) {
      return res.status(400).json({ success: false, message: '该时间段已被预约' });
    }
    
    therapists[therapistIndex].availableTimeSlots[slotIndex].available = false;
    writeData(dataFiles.therapists, therapists);
    
    const appointments = readData(dataFiles.appointments);
    const newAppointment = {
      id: uuidv4(),
      userId: userId,
      userName: req.session.user.name,
      therapistId: therapistId,
      therapistName: therapists[therapistIndex].name,
      therapistExpertise: therapists[therapistIndex].expertise,
      day: day,
      time: time,
      price: therapists[therapistIndex].price,
      consultationMethod: therapists[therapistIndex].consultationMethod,
      description: description,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    
    appointments.push(newAppointment);
    writeData(dataFiles.appointments, appointments);
    
    res.json({
      success: true,
      message: '预约成功，等待咨询师确认',
      appointment: newAppointment
    });
  } catch (error) {
    console.error('创建预约错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/appointments', (req, res) => {
  try {
    const userId = req.session.user.id;
    const appointments = readData(dataFiles.appointments);
    const userAppointments = appointments.filter(a => a.userId === userId);
    
    res.json({
      success: true,
      appointments: userAppointments
    });
  } catch (error) {
    console.error('获取用户预约列表错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/appointments/:id/cancel', (req, res) => {
  try {
    const appointmentId = req.params.id;
    const userId = req.session.user.id;
    const { reason } = req.body;
    
    const appointments = readData(dataFiles.appointments);
    const appointmentIndex = appointments.findIndex(a => a.id === appointmentId && a.userId === userId);
    
    if (appointmentIndex === -1) {
      return res.status(404).json({ success: false, message: '预约不存在或权限不足' });
    }
    
    if (appointments[appointmentIndex].status === 'completed' || appointments[appointmentIndex].status === 'cancelled') {
      return res.status(400).json({ success: false, message: '该预约不能取消' });
    }
    
    const cancelledAppointment = appointments[appointmentIndex];
    appointments[appointmentIndex].status = 'cancelled';
    appointments[appointmentIndex].cancelledBy = 'user';
    appointments[appointmentIndex].cancelledReason = reason;
    appointments[appointmentIndex].cancelledAt = new Date().toISOString();
    
    const therapists = readData(dataFiles.therapists);
    const therapistIndex = therapists.findIndex(t => t.id === cancelledAppointment.therapistId);
    if (therapistIndex !== -1) {
      const slotIndex = therapists[therapistIndex].availableTimeSlots.findIndex(
        slot => slot.day === cancelledAppointment.day && slot.time === cancelledAppointment.time
      );
      if (slotIndex !== -1) {
        therapists[therapistIndex].availableTimeSlots[slotIndex].available = true;
        writeData(dataFiles.therapists, therapists);
      }
    }
    
    writeData(dataFiles.appointments, appointments);
    
    res.json({
      success: true,
      message: '预约已取消',
      appointment: appointments[appointmentIndex]
    });
  } catch (error) {
    console.error('取消预约错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.put('/appointments/:id', (req, res) => {
  try {
    const appointmentId = req.params.id;
    const userId = req.session.user.id;
    const { newDay, newTime, description } = req.body;
    
    if (!newDay || !newTime) {
      return res.status(400).json({ success: false, message: '请选择新的预约时间' });
    }
    
    const appointments = readData(dataFiles.appointments);
    const appointmentIndex = appointments.findIndex(a => a.id === appointmentId && a.userId === userId);
    
    if (appointmentIndex === -1) {
      return res.status(404).json({ success: false, message: '预约不存在或权限不足' });
    }
    
    if (appointments[appointmentIndex].status === 'completed' || appointments[appointmentIndex].status === 'cancelled') {
      return res.status(400).json({ success: false, message: '该预约不能修改' });
    }
    
    const oldAppointment = appointments[appointmentIndex];
    
    const therapists = readData(dataFiles.therapists);
    const therapistIndex = therapists.findIndex(t => t.id === oldAppointment.therapistId);
    
    if (therapistIndex === -1) {
      return res.status(404).json({ success: false, message: '咨询师不存在' });
    }
    
    const newSlotIndex = therapists[therapistIndex].availableTimeSlots.findIndex(
      slot => slot.day === newDay && slot.time === newTime
    );
    
    if (newSlotIndex === -1 || !therapists[therapistIndex].availableTimeSlots[newSlotIndex].available) {
      return res.status(400).json({ success: false, message: '新时间段已被预约' });
    }
    
    const oldSlotIndex = therapists[therapistIndex].availableTimeSlots.findIndex(
      slot => slot.day === oldAppointment.day && slot.time === oldAppointment.time
    );
    if (oldSlotIndex !== -1) {
      therapists[therapistIndex].availableTimeSlots[oldSlotIndex].available = true;
    }
    
    therapists[therapistIndex].availableTimeSlots[newSlotIndex].available = false;
    writeData(dataFiles.therapists, therapists);
    
    appointments[appointmentIndex].day = newDay;
    appointments[appointmentIndex].time = newTime;
    if (description) {
      appointments[appointmentIndex].description = description;
    }
    appointments[appointmentIndex].status = 'pending';
    appointments[appointmentIndex].updatedAt = new Date().toISOString();
    appointments[appointmentIndex].modifiedBy = 'user';
    
    writeData(dataFiles.appointments, appointments);
    
    res.json({
      success: true,
      message: '预约已修改，等待咨询师确认',
      appointment: appointments[appointmentIndex]
    });
  } catch (error) {
    console.error('修改预约错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

module.exports = router;
