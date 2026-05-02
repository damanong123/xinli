const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, '..', 'data');

const dataFiles = {
  therapists: path.join(dataDir, 'therapists.json'),
  salaryNegotiations: path.join(dataDir, 'salary-negotiations.json'),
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

router.get('/profile', (req, res) => {
  try {
    const therapistId = req.session.user.id;
    const therapists = readData(dataFiles.therapists);
    const therapist = therapists.find(t => t.id === therapistId);
    
    if (!therapist) {
      return res.status(404).json({ success: false, message: '咨询师不存在' });
    }
    
    const { password, ...therapistWithoutPassword } = therapist;
    
    res.json({
      success: true,
      therapist: therapistWithoutPassword
    });
  } catch (error) {
    console.error('获取咨询师资料错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.put('/timeslots', (req, res) => {
  try {
    const therapistId = req.session.user.id;
    const { availableTimeSlots } = req.body;
    
    if (!availableTimeSlots || !Array.isArray(availableTimeSlots)) {
      return res.status(400).json({ success: false, message: '请提供有效的时间槽数据' });
    }
    
    const therapists = readData(dataFiles.therapists);
    const therapistIndex = therapists.findIndex(t => t.id === therapistId);
    
    if (therapistIndex === -1) {
      return res.status(404).json({ success: false, message: '咨询师不存在' });
    }
    
    therapists[therapistIndex].availableTimeSlots = availableTimeSlots;
    writeData(dataFiles.therapists, therapists);
    
    res.json({
      success: true,
      message: '时间槽设置已更新',
      availableTimeSlots: therapists[therapistIndex].availableTimeSlots
    });
  } catch (error) {
    console.error('更新时间槽错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/salary-negotiation', (req, res) => {
  try {
    const therapistId = req.session.user.id;
    const negotiations = readData(dataFiles.salaryNegotiations);
    const negotiation = negotiations.find(n => n.therapistId === therapistId);
    
    if (!negotiation) {
      return res.json({ success: true, negotiation: null, message: '暂无薪资协商记录' });
    }
    
    res.json({
      success: true,
      negotiation: negotiation
    });
  } catch (error) {
    console.error('获取薪资协商错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/salary-negotiation/message', (req, res) => {
  try {
    const therapistId = req.session.user.id;
    const { message, proposedSalary, action } = req.body;
    
    const negotiations = readData(dataFiles.salaryNegotiations);
    let negotiationIndex = negotiations.findIndex(n => n.therapistId === therapistId);
    
    if (negotiationIndex === -1) {
      return res.status(404).json({ success: false, message: '协商记录不存在' });
    }
    
    if (message) {
      negotiations[negotiationIndex].messages.push({
        sender: 'therapist',
        message: message,
        timestamp: new Date().toISOString()
      });
    }
    
    if (proposedSalary) {
      negotiations[negotiationIndex].proposedSalary = parseFloat(proposedSalary);
    }
    
    if (action === 'accept') {
      negotiations[negotiationIndex].status = 'agreed';
      
      const therapists = readData(dataFiles.therapists);
      const therapistIndex = therapists.findIndex(t => t.id === therapistId);
      if (therapistIndex !== -1) {
        therapists[therapistIndex].salary = negotiations[negotiationIndex].proposedSalary;
        therapists[therapistIndex].salaryAgreed = true;
        therapists[therapistIndex].isActive = true;
        writeData(dataFiles.therapists, therapists);
      }
      
      negotiations[negotiationIndex].messages.push({
        sender: 'therapist',
        message: '我接受该薪资待遇，可以开始接诊患者了。',
        timestamp: new Date().toISOString()
      });
    } else if (action === 'negotiate') {
      negotiations[negotiationIndex].status = 'waiting_admin_response';
    }
    
    negotiations[negotiationIndex].updatedAt = new Date().toISOString();
    
    writeData(dataFiles.salaryNegotiations, negotiations);
    
    res.json({
      success: true,
      message: action === 'accept' ? '已接受薪资待遇，可以开始接诊患者了' : '消息已发送，等待管理员回复',
      negotiation: negotiations[negotiationIndex]
    });
  } catch (error) {
    console.error('发送薪资协商消息错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/appointments', (req, res) => {
  try {
    const therapistId = req.session.user.id;
    const appointments = readData(dataFiles.appointments);
    const therapistAppointments = appointments.filter(a => a.therapistId === therapistId);
    
    res.json({
      success: true,
      appointments: therapistAppointments
    });
  } catch (error) {
    console.error('获取预约列表错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/appointments/:id/confirm', (req, res) => {
  try {
    const appointmentId = req.params.id;
    const therapistId = req.session.user.id;
    
    const appointments = readData(dataFiles.appointments);
    const appointmentIndex = appointments.findIndex(a => a.id === appointmentId && a.therapistId === therapistId);
    
    if (appointmentIndex === -1) {
      return res.status(404).json({ success: false, message: '预约不存在或权限不足' });
    }
    
    if (appointments[appointmentIndex].status !== 'pending') {
      return res.status(400).json({ success: false, message: '该预约不能确认' });
    }
    
    appointments[appointmentIndex].status = 'confirmed';
    appointments[appointmentIndex].confirmedAt = new Date().toISOString();
    
    writeData(dataFiles.appointments, appointments);
    
    res.json({
      success: true,
      message: '预约已确认',
      appointment: appointments[appointmentIndex]
    });
  } catch (error) {
    console.error('确认预约错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/appointments/:id/cancel', (req, res) => {
  try {
    const appointmentId = req.params.id;
    const therapistId = req.session.user.id;
    const { reason } = req.body;
    
    const appointments = readData(dataFiles.appointments);
    const appointmentIndex = appointments.findIndex(a => a.id === appointmentId && a.therapistId === therapistId);
    
    if (appointmentIndex === -1) {
      return res.status(404).json({ success: false, message: '预约不存在或权限不足' });
    }
    
    if (appointments[appointmentIndex].status === 'completed' || appointments[appointmentIndex].status === 'cancelled') {
      return res.status(400).json({ success: false, message: '该预约不能取消' });
    }
    
    const cancelledAppointment = appointments[appointmentIndex];
    appointments[appointmentIndex].status = 'cancelled';
    appointments[appointmentIndex].cancelledBy = 'therapist';
    appointments[appointmentIndex].cancelledReason = reason;
    appointments[appointmentIndex].cancelledAt = new Date().toISOString();
    
    const therapists = readData(dataFiles.therapists);
    const therapistIndex = therapists.findIndex(t => t.id === therapistId);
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

router.post('/appointments/:id/complete', (req, res) => {
  try {
    const appointmentId = req.params.id;
    const therapistId = req.session.user.id;
    
    const appointments = readData(dataFiles.appointments);
    const appointmentIndex = appointments.findIndex(a => a.id === appointmentId && a.therapistId === therapistId);
    
    if (appointmentIndex === -1) {
      return res.status(404).json({ success: false, message: '预约不存在或权限不足' });
    }
    
    if (appointments[appointmentIndex].status !== 'confirmed') {
      return res.status(400).json({ success: false, message: '只能确认已确认的预约' });
    }
    
    appointments[appointmentIndex].status = 'completed';
    appointments[appointmentIndex].completedAt = new Date().toISOString();
    
    writeData(dataFiles.appointments, appointments);
    
    res.json({
      success: true,
      message: '预约已完成',
      appointment: appointments[appointmentIndex]
    });
  } catch (error) {
    console.error('完成预约错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

module.exports = router;
