const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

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

router.get('/therapists/pending', (req, res) => {
  try {
    const therapists = readData(dataFiles.therapists);
    const pendingTherapists = therapists.filter(t => t.status === 'pending');
    
    const therapistsWithoutPassword = pendingTherapists.map(t => {
      const { password, ...therapistWithoutPassword } = t;
      return therapistWithoutPassword;
    });
    
    res.json({
      success: true,
      therapists: therapistsWithoutPassword
    });
  } catch (error) {
    console.error('获取待审核咨询师错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/therapists/all', (req, res) => {
  try {
    const therapists = readData(dataFiles.therapists);
    
    const therapistsWithoutPassword = therapists.map(t => {
      const { password, ...therapistWithoutPassword } = t;
      return therapistWithoutPassword;
    });
    
    res.json({
      success: true,
      therapists: therapistsWithoutPassword
    });
  } catch (error) {
    console.error('获取所有咨询师错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/therapists/approve', (req, res) => {
  try {
    const { therapistId, salary } = req.body;
    
    if (!therapistId) {
      return res.status(400).json({ success: false, message: '请提供咨询师ID' });
    }
    
    const therapists = readData(dataFiles.therapists);
    const therapistIndex = therapists.findIndex(t => t.id === therapistId);
    
    if (therapistIndex === -1) {
      return res.status(404).json({ success: false, message: '咨询师不存在' });
    }
    
    if (therapists[therapistIndex].status !== 'pending') {
      return res.status(400).json({ success: false, message: '该咨询师不在待审核状态' });
    }
    
    therapists[therapistIndex].status = 'approved';
    therapists[therapistIndex].salary = parseFloat(salary) || 0;
    therapists[therapistIndex].salaryAgreed = false;
    therapists[therapistIndex].isActive = false;
    
    writeData(dataFiles.therapists, therapists);
    
    const negotiations = readData(dataFiles.salaryNegotiations);
    const newNegotiation = {
      id: uuidv4(),
      therapistId: therapistId,
      therapistName: therapists[therapistIndex].name,
      proposedSalary: parseFloat(salary) || 0,
      status: 'waiting_therapist_response',
      messages: [
        {
          sender: 'admin',
          message: `管理员提出薪资待遇：${salary}元/小时`,
          timestamp: new Date().toISOString()
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    negotiations.push(newNegotiation);
    writeData(dataFiles.salaryNegotiations, negotiations);
    
    res.json({
      success: true,
      message: '审核通过，薪资已设置，等待咨询师确认',
      therapist: {
        id: therapists[therapistIndex].id,
        name: therapists[therapistIndex].name,
        status: therapists[therapistIndex].status,
        salary: therapists[therapistIndex].salary
      }
    });
  } catch (error) {
    console.error('审核咨询师错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/therapists/reject', (req, res) => {
  try {
    const { therapistId, reason } = req.body;
    
    if (!therapistId) {
      return res.status(400).json({ success: false, message: '请提供咨询师ID' });
    }
    
    const therapists = readData(dataFiles.therapists);
    const therapistIndex = therapists.findIndex(t => t.id === therapistId);
    
    if (therapistIndex === -1) {
      return res.status(404).json({ success: false, message: '咨询师不存在' });
    }
    
    if (therapists[therapistIndex].status !== 'pending') {
      return res.status(400).json({ success: false, message: '该咨询师不在待审核状态' });
    }
    
    therapists[therapistIndex].status = 'rejected';
    therapists[therapistIndex].rejectReason = reason || '未通过审核';
    
    writeData(dataFiles.therapists, therapists);
    
    res.json({
      success: true,
      message: '已拒绝该咨询师的申请',
      therapist: {
        id: therapists[therapistIndex].id,
        name: therapists[therapistIndex].name,
        status: therapists[therapistIndex].status
      }
    });
  } catch (error) {
    console.error('拒绝咨询师错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/salary-negotiations', (req, res) => {
  try {
    const negotiations = readData(dataFiles.salaryNegotiations);
    
    res.json({
      success: true,
      negotiations: negotiations
    });
  } catch (error) {
    console.error('获取薪资协商错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/salary-negotiations/:id', (req, res) => {
  try {
    const negotiationId = req.params.id;
    const negotiations = readData(dataFiles.salaryNegotiations);
    const negotiation = negotiations.find(n => n.id === negotiationId);
    
    if (!negotiation) {
      return res.status(404).json({ success: false, message: '协商记录不存在' });
    }
    
    res.json({
      success: true,
      negotiation: negotiation
    });
  } catch (error) {
    console.error('获取薪资协商详情错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.post('/salary-negotiations/:id/message', (req, res) => {
  try {
    const negotiationId = req.params.id;
    const { message, proposedSalary } = req.body;
    
    if (!message) {
      return res.status(400).json({ success: false, message: '请输入消息内容' });
    }
    
    const negotiations = readData(dataFiles.salaryNegotiations);
    const negotiationIndex = negotiations.findIndex(n => n.id === negotiationId);
    
    if (negotiationIndex === -1) {
      return res.status(404).json({ success: false, message: '协商记录不存在' });
    }
    
    negotiations[negotiationIndex].messages.push({
      sender: 'admin',
      message: message,
      timestamp: new Date().toISOString()
    });
    
    if (proposedSalary) {
      negotiations[negotiationIndex].proposedSalary = parseFloat(proposedSalary);
    }
    
    negotiations[negotiationIndex].updatedAt = new Date().toISOString();
    
    writeData(dataFiles.salaryNegotiations, negotiations);
    
    res.json({
      success: true,
      message: '消息已发送',
      negotiation: negotiations[negotiationIndex]
    });
  } catch (error) {
    console.error('发送薪资协商消息错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/appointments', (req, res) => {
  try {
    const appointments = readData(dataFiles.appointments);
    const therapists = readData(dataFiles.therapists);
    
    const appointmentsWithDetails = appointments.map(appointment => {
      const therapist = therapists.find(t => t.id === appointment.therapistId);
      return {
        ...appointment,
        therapistName: therapist ? therapist.name : '未知医生',
        therapistExpertise: therapist ? therapist.expertise : '未知领域'
      };
    });
    
    res.json({
      success: true,
      appointments: appointmentsWithDetails
    });
  } catch (error) {
    console.error('获取预约列表错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

router.get('/statistics', (req, res) => {
  try {
    const therapists = readData(dataFiles.therapists);
    const appointments = readData(dataFiles.appointments);
    const users = readData(dataFiles.users);
    
    const stats = {
      totalTherapists: therapists.length,
      pendingTherapists: therapists.filter(t => t.status === 'pending').length,
      approvedTherapists: therapists.filter(t => t.status === 'approved').length,
      rejectedTherapists: therapists.filter(t => t.status === 'rejected').length,
      activeTherapists: therapists.filter(t => t.isActive).length,
      totalAppointments: appointments.length,
      pendingAppointments: appointments.filter(a => a.status === 'pending').length,
      confirmedAppointments: appointments.filter(a => a.status === 'confirmed').length,
      cancelledAppointments: appointments.filter(a => a.status === 'cancelled').length,
      totalUsers: users.length
    };
    
    res.json({
      success: true,
      statistics: stats
    });
  } catch (error) {
    console.error('获取统计数据错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

module.exports = router;
