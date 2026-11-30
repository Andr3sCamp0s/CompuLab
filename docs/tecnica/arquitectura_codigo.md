# Documentación Técnica · Arquitectura del Código y Módulos (CompuLab)

Este documento resume la estructura real implementada en el repositorio `CompuLab`, la responsabilidad de cada módulo y cómo colaboran entre sí.

---

## 1. Arquitectura General del Código

CompuLab implementa un **Monolito Modular** con **Puertos y Adaptadores (Arquitectura Hexagonal)**. Todas las dependencias apuntan hacia el núcleo de dominio (`compulab/dominio/`), nunca hacia afuera:

```text
  [ Pruebas / API / Cron / Frontend ]
                  │
                  ▼  invoca ejecutar()
  [ compulab/aplicacion/ ]      (Controladores de los 3 casos de uso)
                  │
                  ▼  usa entidades, errores y puertos (Protocol)
  [ compulab/dominio/ ]         (Reglas de negocio puras · CERO BD, red o reloj)
                  ▲
                  │  implementa los Protocol del dominio (DIP)
  [ compulab/infraestructura/ ] (ExportadorBecasCSV, dobles en memoria, adaptadores reales)
```

---

## 2. Mapa de Módulos del Núcleo (`compulab/`)

### Capa de Dominio (`compulab/dominio/`)
Todas las entidades protegen sus atributos con prefijo privado (`_`), exponen propiedades de solo lectura (`@property`), validan invariantes en `__init__` y utilizan `Decimal` (cero `float`) para dinero y cálculos de horas:

- **`errores.py`:** Jerarquía `ErrorDeDominio` con excepciones tipificadas para los 3 casos de uso (`AsistenteInactivo`, `CoordinadorNoAutorizado`, `TraslapeDeTurno`, `TopeSemanalExcedido`, `BloqueFueraDeDisponibilidad`, `LaboratorioCerrado`, `MaquinaFueraDeServicio`, `DuracionReservaExcedida`, `LimiteReservasActivasExcedido`, `LimiteHorasSemanalesExcedido`, `MaquinaYaReservada`, `PeriodoNoFinalizado`, `TarifaNoEncontrada`, `CierreInvalido`, `MarcaInvalida`, etc.).
- **`puertos.py`:** Todos los contratos (`Protocol`) inyectables del sistema:
  - Transversales: `Reloj`, `Notificador`, `AutorizadorLaboratorios`.
  - Horarios (CU-1): `RepositorioAsistentes`, `RepositorioTurnos`.
  - Máquinas (CU-2): `RepositorioMaquinas`, `RepositorioReservas`, `GeneradorIdReserva`.
  - Liquidación (CU-3): `CatalogoTarifas`, `RepositorioMarcas`, `RepositorioAsistentesLiquidacion`, `RepositorioCierres`, `ExportadorBecas`.
- **`asistentes.py`:** `BloqueHorario` (disponibilidad semanal domingo=0..sábado=6) y `Asistente` (estado activo/inactivo, tope semanal de horas, verificación de disponibilidad).
- **`horarios.py`:** `Turno` (validación de intervalo, mismo día, traslapes, ciclo de ofertas y reasignaciones, duración en `Decimal`) y `inicio_semana_domingo()` (semana unificada domingo–sábado).
- **`maquinas.py`:** `Maquina` (disponibilidad y cambio de servicio) y `Reserva` (límite máximo de 2 h en constructor, detección de traslapes y transiciones de estado).
- **`liquidacion.py`:** `CategoriaAsistente`, `TarifaVigente`, `PoliticaRecargo` (inicio programado ≥ 18:00 o sábado/domingo), `MarcaAsistencia`, `AsistenteLiquidacion`, `LineaPago` y `CierreMensual` (inmutable por clave `(anno, mes)`).

### Capa de Aplicación (`compulab/aplicacion/`)
Patrón **Controlador por caso de uso (GRASP)** — cada clase recibe sus puertos por constructor y expone un único método público `ejecutar(...)`:

- **`asignar_turno.py` (`AsignarTurno` — CU-1):** Valida permisos del coordinador sobre el laboratorio, asistente activo, disponibilidad declarada (o aceptación excepcional explícita), ausencia de traslapes en la semana domingo–sábado y respeto al tope semanal de Becas.
- **`reservar_maquina.py` (`ReservarMaquina` — CU-2):** Valida máquina existente y en servicio, cobertura de turno en el laboratorio (lab abierto), ausencia de traslape en la máquina, máximo 1 reserva activa simultánea del estudiante, máximo 2 h por reserva y tope de 6 h semanales (contando reservas activas y finalizadas).
- **`cerrar_mes.py` (`CerrarMes` — CU-3):** Valida que el mes haya concluido según el reloj inyectado, garantiza idempotencia e inmutabilidad por `(anno, mes)`, divide marcas que cruzan semana o fin de mes consumiendo tope cronológicamente de domingo a sábado, aplica tarifa vigente y recargos, registra horas sobre el tope sin pago, genera el CSV de Becas y notifica excesos a Coordinación de Soporte.

### Capa de Infraestructura (`compulab/infraestructura/`)
- **`exportador_becas.py` (`ExportadorBecasCSV`):** Capa anticorrupción que genera el CSV mensual aceptado por Becas/Planilla.
- **`dobles.py`:** Dobles en memoria (`RelojFijo`, `NotificadorEspia`, repositorios en memoria y generadores) que permiten ejecutar toda la suite de pruebas en < 1 segundo sin BD ni red.

---

## 3. Pruebas y Funciones de Aptitud (`tests/`)

- **`tests/test_asignar_turno.py`:** Pruebas de dominio y aceptación de CU-1.
- **`tests/test_reservar_maquina.py`:** Pruebas de dominio y aceptación de CU-2 (incluyendo cuota semanal con reservas finalizadas).
- **`tests/test_cerrar_mes.py`:** Pruebas de dominio y aceptación de CU-3 (poscondiciones, extensiones, casos límite de cruce de mes/semana y precisión monetaria).
- **`tests/fitness/test_regla_dependencia.py`:** Función de aptitud 1 (AST): inspecciona `compulab/dominio/` y falla el build ante imports prohibidos o llamadas directas al reloj del sistema (`datetime.now()`), acompañada de su prueba con violación plantada.
- **`tests/fitness/test_integridad_dominio.py`:** Función de aptitud 2 (AST): exige atributos privados (`_`) en `__init__` de las clases de dominio y prohíbe `float` en `liquidacion.py`, acompañada de su prueba con violación plantada.

---

## 4. Base de Datos (`db/`) y Frontend (`frontend/`)

- **`db/schema.sql` y `db/disenno.md`:** Diseño relacional para **PostgreSQL 14** con tabla `campus`, `TIMESTAMPTZ`, `NUMERIC` para montos, `EXCLUDE USING gist` para evitar traslapes en horarios/turnos/reservas, `UNIQUE` parcial para máximo 1 reserva activa por estudiante, triggers de inmutabilidad en cierres/tarifas y triggers con `pg_advisory_xact_lock` para topes semanales.
- **`frontend/`:** Prototipo web interactivo en **React 19 + TypeScript estricto + Vite + Tailwind CSS + HeroUI + Recharts + Vitest** (datos simulados sin BD) cubriendo los 4 roles (Coordinador de Soporte, Coordinador de Laboratorio, Asistente y Estudiante).
- **Contenedores:** `Dockerfile`, `docker-compose.yml` (`postgres:14-alpine` con carga automática de `db/schema.sql`, `backend` Python 3.11 no-root que valida `pytest -v` y queda activo con `init: true` hasta `docker compose down`, y perfil `frontend` con `node:20-alpine` en el puerto `5173`) y `.env.example`.
