@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js，请先安装 Node.js LTS。
  pause
  exit /b 1
)
if not exist "node_modules\express\package.json" (
  echo 正在安装网站依赖...
  call npm.cmd install
  if errorlevel 1 (
    echo 依赖安装失败，请检查网络后重试。
    pause
    exit /b 1
  )
)
echo 正在启动班级活动照片球...
node server.js
pause
