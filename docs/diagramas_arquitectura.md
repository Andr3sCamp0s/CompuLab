
# Diagramas de arquitectura — CompuLab

Diagramas fuente de la arquitectura de CompuLab en formato Mermaid.
La descripción y justificación arquitectónica se encuentra en el documento final del proyecto.

## Diagrama C4 — Nivel 2 (Contenedores)

```mermaid
flowchart LR
    U["Usuarios CompuLab<br/>(Coordinadores, Asistentes,<br/>Estudiantes)"]

    subgraph TEC["Infraestructura Linux del TEC (Contenedores OCI)"]
        WEB["Aplicación Web CompuLab<br/>React + Vite + HeroUI<br/>(Nginx estático)"]
        API["Monolito Modular CompuLab<br/>Python 3.11 + API REST<br/>(Reclutamiento · Horarios ·<br/>Máquinas · Liquidación)"]
        CRON["Planificador de Tareas<br/>Python CLI / Cron Linux<br/>(Cierre día 1, vencimientos 24h,<br/>liberación 15 min)"]
        DB[("Base de Datos<br/>PostgreSQL 14<br/>(Esquema CompuLab)")]
    end

    DIR["Directorio Institucional<br/>(Centro de Cómputo)"]
    BEC["Oficina de Becas / Planilla<br/>(Recepción mensual)"]

    U -->|"HTTPS / Navegador<br/>(móvil y escritorio)"| WEB
    WEB -->|"HTTPS / JSON (API REST v1)"| API
    API -->|"TCP / SQL (psycopg)"| DB
    CRON -->|"HTTPS / API REST"| API
    API -->|"HTTPS / JSON (timeout 2s +<br/>circuit breaker)"| DIR
    API -->|"Exportación archivo CSV<br/>(Capa anticorrupción)"| BEC

    style DIR stroke-dasharray: 5 5
    style BEC stroke-dasharray: 5 5
```

## Arquitectura interna y regla de dependencia

```mermaid
flowchart TB
    ENT["Capa de Entrega<br/>(API REST · CLI Cron)"]
    APP["Capa de Aplicación<br/>(Controladores por caso de uso:<br/>AsignarTurno · ReservarMaquina · CerrarMes)"]
    DOM["Capa de Dominio (Núcleo Puro)<br/>(Entidades ricas · Invariantes · Errores · Puertos Protocol)<br/>Sin dependencias directas de BD, red, archivos o reloj"]
    INF["Capa de Infraestructura<br/>(Repos PostgreSQL 14 · ExportadorBecasCSV ·<br/>AdaptadorDirectorio · Reloj · Dobles en memoria)"]

    ENT -->|"invoca ejecutar()"| APP
    APP -->|"orquesta entidades y puertos"| DOM
    INF -->|"implementa Protocol de"| DOM
```

La regla de dependencia se verifica mediante
`tests/fitness/test_regla_dependencia.py`.
