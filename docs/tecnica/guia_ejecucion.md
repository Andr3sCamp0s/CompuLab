# Guía técnica de ejecución

Esta guía describe los procedimientos para ejecutar el prototipo web, verificar el núcleo de dominio, ejecutar las pruebas automatizadas y levantar el entorno de base de datos.

## 1. Obtener el proyecto

```bash
git clone https://github.com/Andr3sCamp0s/CompuLab.git
cd CompuLab
```

## 2. Ejecución mediante Docker (recomendada)

### Requisitos

- Git.
- Docker con Docker Compose.

No es necesario instalar Python, Node.js ni PostgreSQL directamente en el equipo, ya que las imágenes de Docker contienen las dependencias necesarias.

### Configuración del entorno

El proyecto dispone de valores predeterminados para sus variables de entorno. Opcionalmente, pueden personalizarse mediante un archivo `.env`.

Windows (PowerShell):

```powershell
Copy-Item .env.example .env
```

Linux / macOS:

```bash
cp .env.example .env
```

Validar la configuración:

```bash
docker compose config
```

### Ejecutar el frontend

```bash
docker compose up --build
```

La aplicación estará disponible en http://localhost:5173, utilizando el puerto predeterminado.

El frontend utiliza datos simulados y funciona de manera independiente del núcleo Python y de PostgreSQL.

### Ejecutar las pruebas del núcleo Python

```bash
docker compose run --rm --build --no-deps backend pytest -q
```

Este comando ejecuta las pruebas de los tres casos de uso y las funciones de aptitud arquitectónica sin levantar PostgreSQL.

Para obtener una salida detallada:

```bash
docker compose run --rm --build --no-deps backend pytest -v
```

### Ejecutar las pruebas del frontend

```bash
docker compose run --rm --build frontend npm test
```

También es posible verificar la compilación y el análisis estático:

```bash
docker compose run --rm --build frontend npm run build
docker compose run --rm --build frontend npm run lint
```

### Levantar todos los servicios

```bash
docker compose --profile backend up -d --build
```

Este comando levanta los tres servicios:

| Servicio | Tecnología | Responsabilidad |
|---|---|---|
| `frontend` | Node.js 24 | Prototipo web interactivo. |
| `backend` | Python 3.11 | Ejecución del núcleo y sus pruebas. |
| `db` | PostgreSQL 14 | Entorno de base de datos. |

PostgreSQL ejecuta los scripts de inicialización del directorio `db/` cuando se crea el volumen de datos por primera vez.

El backend espera a que PostgreSQL esté disponible, ejecuta `pytest -v` y, si las pruebas finalizan correctamente, permanece activo hasta que se detiene el entorno.

El núcleo Python se ejecuta con un usuario no privilegiado dentro del contenedor.

### Consultar el estado de los servicios

```bash
docker compose --profile backend ps
```

### Consultar registros

```bash
docker compose logs frontend
docker compose logs backend
docker compose logs db
```

### Repetir las pruebas del backend

Si el contenedor del backend se encuentra activo:

```bash
docker compose exec backend pytest -v
```

### Detener los contenedores

```bash
docker compose --profile backend down
```

Para eliminar también los volúmenes y reiniciar la base de datos:

```bash
docker compose --profile backend down -v
```

**Advertencia:** la opción `-v` elimina los datos persistidos en el volumen de PostgreSQL.

## 3. Ejecución manual del núcleo Python

### Requisitos

- Python 3.11 o superior.
- Git.

### Crear el entorno virtual

Windows (PowerShell):

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Linux / macOS:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### Instalar dependencias

```bash
python -m pip install -e ".[dev]"
```

### Ejecutar todas las pruebas

```bash
python -m pytest -v
```

### Ejecutar pruebas específicas

| Comando | Alcance |
|---|---|
| `python -m pytest tests/test_asignar_turno.py -v` | CU1: Asignar turno. |
| `python -m pytest tests/test_reservar_maquina.py -v` | CU2: Reservar máquina. |
| `python -m pytest tests/test_cerrar_mes.py -v` | CU3: Cerrar mes. |
| `python -m pytest tests/fitness/ -v` | Funciones de aptitud y pruebas negativas. |
| `python -m pytest -q` | Suite completa con salida compacta. |

Las pruebas del núcleo utilizan dobles en memoria, por lo que no requieren conexiones reales con PostgreSQL ni con servicios institucionales.

## 4. Ejecución manual del frontend

### Requisitos

- Node.js 24 LTS.
- npm.

### Instalar dependencias y ejecutar

```bash
cd frontend
npm ci
npm run dev
```

La aplicación estará disponible en http://localhost:5173.

### Verificar el frontend

```bash
npm run build
npm run lint
npm test
```

| Comando | Propósito |
|---|---|
| `npm run build` | Verificar la compilación y generar la distribución. |
| `npm run lint` | Realizar el análisis estático del código. |
| `npm test` | Ejecutar las pruebas automatizadas con Vitest. |

## 5. Consideraciones sobre el alcance

- El frontend es un prototipo interactivo con datos simulados.
- El núcleo Python implementa los tres casos de uso seleccionados.
- PostgreSQL contiene el esquema relacional diseñado para el sistema.
- Las pruebas automatizadas verifican las reglas de negocio y las restricciones arquitectónicas.
- Las integraciones institucionales corresponden a la arquitectura propuesta.
- La ejecución del frontend y las pruebas del núcleo no requieren servicios institucionales externos.
