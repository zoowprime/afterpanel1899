@echo off
chcp 65001 >nul
title After Story 1899 - Bot + Panel
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installe. Installe la version LTS sur https://nodejs.org puis relance ce fichier.
  start https://nodejs.org
  pause
  exit /b
)

rem Windows enleve parfois le point au telechargement : env -> .env
if not exist .env if exist env ren env .env
if not exist .env if exist env.txt ren env.txt .env

if not exist .env (
  echo Le fichier .env manque dans ce dossier. Copie .env.example en .env, remplis-le puis relance.
  pause
  exit /b
)

if not exist node_modules (
  echo Installation des dependances, une seule fois...
  call npm install
)
if not exist .next (
  echo Preparation du panel, une seule fois...
  call npm run build
)

echo Lancement du bot et du panel : http://localhost:3000
echo Ferme cette fenetre pour tout arreter.
call npm start
pause
