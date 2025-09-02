<?php
session_start();

// 验证用户是否已登录
function checkAuth() {
    // 检查基本登录状态
    if (!isset($_SESSION['admin_logged_in']) || $_SESSION['admin_logged_in'] !== true) {
        return false;
    }
    
    // 检查会话token
    if (!isset($_SESSION['admin_token'])) {
        return false;
    }
    
    // 检查IP地址（防止会话劫持）
    if (!isset($_SESSION['admin_ip']) || $_SESSION['admin_ip'] !== $_SERVER['REMOTE_ADDR']) {
        return false;
    }
    
    // 检查User-Agent（防止会话劫持）
    if (!isset($_SESSION['admin_user_agent']) || $_SESSION['admin_user_agent'] !== $_SERVER['HTTP_USER_AGENT']) {
        return false;
    }
    
    // 检查会话是否过期（24小时）
    if (!isset($_SESSION['login_time']) || (time() - $_SESSION['login_time']) > 86400) {
        return false;
    }
    
    return true;
}

// 如果未通过验证，返回错误
if (!checkAuth()) {
    header('HTTP/1.1 401 Unauthorized');
    echo '未授权访问';
    exit;
}
?>
