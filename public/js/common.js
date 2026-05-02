async function checkAuth(requiredRole) {
    try {
        const response = await fetch('/api/auth/current-user');
        const result = await response.json();
        
        if (!result.success) {
            window.location.href = '/login.html';
            return false;
        }
        
        if (requiredRole && result.user.role !== requiredRole) {
            switch (result.user.role) {
                case 'admin':
                    window.location.href = '/admin/dashboard.html';
                    break;
                case 'therapist':
                    window.location.href = '/therapist/dashboard.html';
                    break;
                case 'user':
                    window.location.href = '/user/dashboard.html';
                    break;
                default:
                    window.location.href = '/';
            }
            return false;
        }
        
        return result.user;
    } catch (error) {
        console.error('认证检查错误:', error);
        window.location.href = '/login.html';
        return false;
    }
}

async function logout() {
    try {
        const response = await fetch('/api/auth/logout');
        const result = await response.json();
        
        if (result.success) {
            window.location.href = '/login.html';
        }
    } catch (error) {
        console.error('退出登录错误:', error);
        window.location.href = '/login.html';
    }
}

function showAlert(message, type, containerId = 'alert-container') {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    const alertClass = type === 'success' ? 'alert-success' : 
                       type === 'error' ? 'alert-error' : 'alert-info';
    
    container.innerHTML = `
        <div class="alert ${alertClass}">
            ${message}
        </div>
    `;

    setTimeout(() => {
        container.innerHTML = '';
    }, 5000);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getStatusBadgeClass(status) {
    const statusMap = {
        'pending': 'status-pending',
        'approved': 'status-approved',
        'rejected': 'status-rejected',
        'active': 'status-active',
        'confirmed': 'status-confirmed',
        'cancelled': 'status-cancelled',
        'completed': 'status-completed'
    };
    return statusMap[status] || 'status-pending';
}

function getStatusText(status) {
    const statusMap = {
        'pending': '待审核',
        'approved': '已通过',
        'rejected': '已拒绝',
        'active': '活跃',
        'confirmed': '已确认',
        'cancelled': '已取消',
        'completed': '已完成'
    };
    return statusMap[status] || status;
}

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.classList.remove('active');
            }
        });
    });
    
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', function() {
            const modal = this.closest('.modal');
            if (modal) {
                modal.classList.remove('active');
            }
        });
    });
});
