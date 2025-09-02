<?php
// 引入认证验证
require_once 'auth.php';

header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: no-cache, no-store, must-revalidate');

$action = $_REQUEST['action'] ?? 'get';
$mdPath = __DIR__ . '/../content/tutorial.md';

if (!file_exists($mdPath)) {
  http_response_code(404);
  echo "Markdown 文件不存在";
  exit;
}

if ($action === 'get') {
  readfile($mdPath);
  exit;
}

if ($action === 'save') {
  if (!isset($_POST['content'])) {
    http_response_code(400);
    echo '缺少 content';
    exit;
  }
  $content = $_POST['content'];
  // 简单防护：确保是 UTF-8 文本
  if (!mb_check_encoding($content, 'UTF-8')) {
    http_response_code(400);
    echo '编码错误，需 UTF-8';
    exit;
  }
  // 写入文件
  $ok = file_put_contents($mdPath, $content);
  if ($ok === false) {
    http_response_code(500);
    echo '保存失败，可能没有写入权限';
    exit;
  }
  echo 'OK';
  exit;
}

http_response_code(400);
echo '未知操作';
?>


