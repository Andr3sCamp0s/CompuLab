# Guía Técnica de Ejecución · CompuLab

Pasos y comandos completos para correr el núcleo en Python, las funciones de aptitud, el entorno de contenedores Linux con PostgreSQL 14 y el prototipo web en HeroUI.

---

## 1. Requisitos previos

- **Python 3.11 o superior** (núcleo ejecutable y pruebas `pytest`).
- **Git** (control de versiones).
- **Node.js 20 LTS** (para compilar y probar `frontend/`).
- **Docker / Docker Compose** *(opcional, para levantar PostgreSQL 14 y contenedores Linux)*.

---

## 2. Núcleo en Python y Funciones de Aptitud (sin BD ni Docker)

```bash
git clone https://github.com/Andr3sCamp0s/CompuLab.git
cd CompuLab
```

Crear y activar entorno virtual (recomendado):

- **Windows (PowerShell):**
  ```powershell
  python -m venv .venv
  .\.venv\Scripts\Activate.ps1
  ```
- **Linux / macOS:**
  ```bash
  python3 -m venv .venv
  source .venv/bin/activate
  ```

Instalar dependencias y ejecutar toda la suite (91 pruebas):
```bash
pip install -e ".[dev]"
pytest -v
```

Comandos por módulo:
```bash
pytest tests/test_asignar_turno.py -v     # CU-1: Asignar turno
pytest tests/test_reservar_maquina.py -v  # CU-2: Reservar máquina
pytest tests/test_cerrar_mes.py -v        # CU-3: Cerrar mes
pytest tests/fitness/ -v                  # Funciones de aptitud + pruebas negativas
pytest -q                                 # Salida compacta
```

---

## 3. Frontend Interactivo (React + Vite + HeroUI)

```bash
cd frontend
npm install
npm run dev       # Servidor local en http://localhost:5173
```

Verificación de tipos, build, linter y pruebas Vitest:
```bash
npm run build
npm test
npm run lint
```

---

## 4. Contenedores Linux con Docker Compose (PostgreSQL 14 + Backend + Frontend)

Preparar variables de entorno:
```powershell
Copy-Item .env.example .env   # Windows PowerShell (Linux/macOS: cp .env.example .env)
```

Validar y levantar los contenedores:
```bash
docker compose config
docker compose up -d --build                        # PostgreSQL 14 + Backend
docker compose --profile frontend up -d --build     # PostgreSQL 14 + Backend + Frontend (puerto 5173)
```

Al iniciar, `compulab-db` ejecuta `db/schema.sql` automáticamente y `compulab-backend` corre `pytest -v` y permanece activo hasta que ejecutes `docker compose down`.

Ver logs o re-ejecutar pruebas dentro del contenedor:
```bash
docker logs compulab-backend
docker exec compulab-backend pytest -v
```

Apagar contenedores:
```bash
docker compose --profile frontend down      # Detiene los 3 contenedores conservando datos de PostgreSQL
docker compose --profile frontend down -v   # Borra también el volumen para reiniciar la BD desde cero
```
