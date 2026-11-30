
# Documentación técnica

Este documento describe la organización del código, las responsabilidades de sus componentes y los mecanismos de verificación del proyecto.

## 1. Arquitectura del código

CompuLab adopta un monolito modular con puertos y adaptadores, manteniendo la lógica de negocio independiente de la infraestructura.

```text
compulab/
├── dominio/          Entidades, invariantes, errores y puertos.
├── aplicacion/       Controladores de casos de uso.
└── infraestructura/ Adaptadores y dobles de prueba.
```

La capa de aplicación utiliza las entidades y los puertos del dominio. La infraestructura implementa dichos puertos, permitiendo sustituir las dependencias externas sin modificar las reglas de negocio.

Los casos de uso reciben sus dependencias mediante el constructor.

## 2. Núcleo de dominio

| Archivo | Responsabilidad |
|---|---|
| `errores.py` | Excepciones asociadas a las reglas de negocio. |
| `puertos.py` | Contratos de repositorios, reloj, autorización, notificación y exportación. |
| `asistentes.py` | Modelo de asistentes, disponibilidad y topes semanales. |
| `horarios.py` | Modelo de turnos, duración, traslapes y asignaciones. |
| `maquinas.py` | Modelo de máquinas, reservas y transiciones de estado. |
| `liquidacion.py` | Marcas de asistencia, tarifas, recargos, líneas de pago y cierres mensuales. |

El dominio protege sus atributos mediante encapsulamiento, valida sus invariantes y utiliza `Decimal` para los cálculos monetarios.

Las operaciones semanales utilizan la convención de domingo a sábado.

## 3. Casos de uso

Los controladores se encuentran en `compulab/aplicacion/`.

### CU1 — Asignar turno

`asignar_turno.py` — `AsignarTurno`

Valida la autorización del coordinador, el estado del asistente, su disponibilidad, los traslapes y el tope semanal antes de registrar el turno.

### CU2 — Reservar máquina

`reservar_maquina.py` — `ReservarMaquina`

Valida el estado de la máquina, la cobertura del laboratorio, los traslapes y las restricciones del estudiante: máximo dos horas por reserva, una reserva activa y seis horas semanales.

### CU3 — Cerrar mes

`cerrar_mes.py` — `CerrarMes`

Consolida las horas trabajadas, aplica las tarifas y recargos vigentes, identifica los excesos semanales y genera el archivo CSV destinado a Becas.

El cierre es inmutable e idempotente y se identifica mediante una combinación única de año y mes.

## 4. Infraestructura

| Archivo | Responsabilidad |
|---|---|
| `exportador_becas.py` | Generación del CSV según el contrato de integración propuesto. |
| `dobles.py` | Implementaciones en memoria de los puertos utilizados por los casos de uso y sus pruebas. |

Los dobles permiten verificar el núcleo sin establecer conexiones reales con PostgreSQL, el directorio institucional u otros servicios externos.

## 5. Pruebas automatizadas

| Archivo | Alcance |
|---|---|
| `tests/test_asignar_turno.py` | Reglas de negocio y escenarios del CU1. |
| `tests/test_reservar_maquina.py` | Reglas de negocio y escenarios del CU2. |
| `tests/test_cerrar_mes.py` | Cálculo de liquidaciones, tarifas, excesos, cierre y exportación. |
| `tests/fitness/test_regla_dependencia.py` | Verificación de las restricciones de dependencia del dominio. |
| `tests/fitness/test_integridad_dominio.py` | Verificación del encapsulamiento y las restricciones de precisión monetaria. |

Las funciones de aptitud utilizan análisis estático mediante AST e incluyen pruebas que introducen deliberadamente violaciones para comprobar su capacidad de detección.

## 6. Base de datos

El directorio `db/` contiene el esquema SQL y la documentación del diseño relacional para PostgreSQL 14.

El diseño contempla restricciones de integridad, índices, mecanismos de control de concurrencia, prevención de traslapes e inmutabilidad de los cierres mensuales.

## 7. Frontend

El directorio `frontend/` contiene el prototipo funcional desarrollado con React, TypeScript estricto, Vite, HeroUI y Tailwind CSS.

```text
frontend/src/
├── components/  Componentes reutilizables.
├── config/      Configuración de navegación.
├── context/     Estado compartido del prototipo.
├── domain/      Modelos y contratos.
├── mocks/       Datos simulados.
├── pages/       Interfaces organizadas por rol.
├── services/    Reglas de negocio y pruebas.
└── utils/       Funciones auxiliares.
```

El prototipo representa las funcionalidades de los cuatro roles del sistema mediante datos simulados. Las reglas de negocio del frontend se verifican con Vitest.

No requiere conexiones reales con el núcleo Python ni con PostgreSQL para su ejecución.

## 8. Ejecución

La configuración de Docker permite construir los contenedores e instalar sus dependencias automáticamente.

Las instrucciones de ejecución y verificación se encuentran en el `README.md` de la raíz del repositorio y en `docs/tecnica/guia_ejecucion.md`.
