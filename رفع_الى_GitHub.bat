@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist .git git init -b main
git add -A
git commit -m "Nos Istikan site" 
gh repo create nos-istikan --public --source=. --remote=origin --push
if errorlevel 1 (echo Repo may exist, pushing... & git remote add origin https://github.com/alijasimittg-sudo/nos-istikan.git 2>nul & git push -u origin main)
gh api -X POST repos/alijasimittg-sudo/nos-istikan/pages -f "source[branch]=main" -f "source[path]=/" 
echo.
echo Site: https://alijasimittg-sudo.github.io/nos-istikan/
pause
