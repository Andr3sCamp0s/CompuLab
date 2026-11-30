# CompuLab
Sistema de gestión de laboratorios de cómputo del TEC.
Proyecto de Diseño de Software — II Semestre, 2026. Por: Sebastián Aguilar, Andrés Campos y Xavier Céspedes. 
## Ejecución
- Requisito: Docker con Docker Compose.
- Levantar el frontend: `docker compose up --build`.
- Acceder a la aplicación: http://localhost:5173.
- Pruebas del núcleo: `docker compose run --rm --build --no-deps backend pytest -q`.
- Pruebas del frontend: `docker compose run --rm --build frontend npm test`.
- Documentación del diseño disponible en `docs/` y esquema de base de datos en `db/`.
