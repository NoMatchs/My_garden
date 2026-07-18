@echo off
start cmd /k "npx serve dist"
timeout /t 2
start cmd /k "ngrok http 3000"
echo ✅ 服务已启动！查看 ngrok 窗口获取公网地址