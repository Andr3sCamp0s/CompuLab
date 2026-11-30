# 6. Trazabilidad 

## 6.1 Requerimientos funcionales

La matriz relaciona cada requerimiento con su diseño, implementación y evidencia de prueba. **N:** núcleo Python; **P:** prototipo simulado; **D:** diseño. La cobertura indicada corresponde a los artefactos disponibles, no a una certificación del último commit.

| ID | Requerimiento | Diseño / implementación | Pruebas | Cobertura |
|---|---|---|---|---|
| RF-01 | Soporte abre convocatoria semestral | Reclutamiento; `recruitmentService.ts` | `recruitmentService.test.ts`: creación y unicidad de convocatoria | P; persistencia real D |
| RF-02 | Estudiante presenta disponibilidad y laboratorios | Reclutamiento; `recruitmentService.ts`, `recruitment.ts` | `recruitmentService.test.ts`: postulación, disponibilidad y duplicados | P |
| RF-03 | Soporte cita y registra entrevistas | Reclutamiento; `recruitmentService.ts` | `recruitmentService.test.ts`: programación y resultado | P |
| RF-04 | Admisión con categoría y tope; rechazo permite postulación posterior | Reclutamiento; modelo de asistentes y convocatoria | `recruitmentService.test.ts`: decisión y validación | P parcial: la admisión no garantiza el alta integrada del asistente activo; verificar nuevo semestre |
| RF-05 | Renuncia o baja; bloquear asignaciones, liberar turnos futuros y avisar | Reclutamiento/Horarios; `asistentes`, `turnos` en BD; estado activo | `assignmentService.test.ts`: rechazo de inactivo | D/P parcial: falta demostrar baja integral, reasignación y aviso |
| RF-06 | Soporte modifica tope fijado por Becas | Reclutamiento/Horarios; atributo de tope del asistente | Pruebas de aplicación del tope en asignación y pago, no de edición | D: edición y versionamiento histórico pendientes |
| RF-07 | CU1: asignar exactamente un asistente, evitar traslapes y exceso, exigir aceptación fuera de disponibilidad | Horarios; `aplicacion/asignar_turno.py`, `dominio/horarios.py`, `assignmentService.ts`; ADR-0002 | `test_asignar_turno.py`, `assignmentService.test.ts` | N/P; verificar ejecución integrada. Los espacios sin asignar son pendientes de cobertura, no asignaciones válidas |
| RF-08 | Coordinador local solo su laboratorio; Soporte todos | CU1; `AutorizadorLaboratorios`, selectores y servicios de horarios | `test_asignar_turno.py`, `assignmentService.test.ts` | N/P; identidad real D |
| RF-09 | Ofrecer, tomar, retirar, aprobar/rechazar y vencer 24 h antes; revalidar reglas | Horarios; `shiftOfferService.ts`, `demoClockService.ts` | `shiftOfferService.test.ts` | P; toma concurrente atómica D |
| RF-10 | Entrada/salida reales desde móvil; turno sin entrada y aviso | Asistencia; `attendanceService.ts`, `demoClockService.ts`, `operationalEvents.ts` | `attendanceService.test.ts`, `operationalEvents.test.ts` | P; reloj y avisos simulados, sin verificación física de ubicación |
| RF-11 | Consultar turnos sin asignar y no cubiertos por semana | Horarios; `laboratorySelectors.ts` y selectores de horarios | `laboratorySelectors.test.ts` | P |
| RF-12 | CU2: máquina operativa, cobertura, máximo 2 h, 1 activa y 6 h semanales | Máquinas; `reservationService.ts`, `reservationSelectors.ts`; ADR-0002 | `reservationService.test.ts`; `test_reservar_maquina.py` pendiente de inspección final | P; N por verificar (archivos Python vacíos en copia base) |
| RF-13 | Liberación a los 15 min; cancelación por pérdida de cobertura y aviso | Máquinas/Horarios; `demoClockService.ts`, `reservationSelectors.ts`, `operationalEvents.ts` | `reservationLifecycleService.test.ts`, `operationalEvents.test.ts` (avisos operativos) | P; revisar saltos de reloj y pérdida de cobertura; planificador real D |
| RF-14 | Asistente de turno reporta avería; cancela reservas futuras; asistente/coordinador registra reparación | Máquinas; `machineService.ts`, `MachineIncident`, `OperationalNotice` | `machineService.test.ts`, `operationalEvents.test.ts` | P; historial y aviso en memoria |
| RF-15 | Soporte consulta máquinas afectadas y uso restante por semana y laboratorio | Reportes; `machineHistorySelectors.ts`, `WeeklyMachineReport.tsx` | `operationalEvents.test.ts`: conteo distinto y exclusión de afectadas | P; fechas de averías iniciales desconocidas, no inventadas |
| RF-16 | CU3: cierre día 1, horas reales, tarifa de categoría y recargo por inicio programado o fin de semana | Liquidación; `CerrarMes`, `MarcaAsistencia`, `TarifaVigente`, `LineaPago`; ADR-0003 y ADR-0005 | `test_cerrar_mes.py`, `paymentCalculator.test.ts`, `paymentService.test.ts` | N/P; disparador automático real D; verificar versión TS final |
| RF-17 | Excesos sin pago y aviso a Soporte; cierre inmutable e idempotente | Liquidación; `CierreMensual`, `RepositorioCierres`, `Notificador`; ADR-0005; triggers SQL | `test_cerrar_mes.py`, `paymentCalculator.test.ts`, `paymentService.test.ts` | N/P; avisos externos y transacción real D |
| RF-18 | Soporte configura tarifas/recargo por vigencia y genera archivo para Becas/Planilla | Liquidación; `CatalogoTarifas`, `ExportadorBecasCSV`, `policyService.ts`, `paymentExporter.ts`; ADR-0003 | `test_cerrar_mes.py`, `policyService.test.ts`, `paymentExporter.test.ts` | N/P; CSV propuesto de diez columnas, sin aceptación institucional acreditada |

## 6.2 Atributos de calidad y restricciones

| ID | Atributo / restricción | Decisión o evidencia | Verificación |
|---|---|---|---|
| QA-01 | p95 < 500 ms; error técnico < 0,5%; 200 solicitudes/min durante 15 min | ADR-0001, monolito modular; ADR-0004, evitar caché externa | Pruebas unitarias no acreditan carga; ejecutar ensayo contra API y BD reales |
| QA-02 | Disponibilidad mensual ≥ 99,5%; fallo rápido ≤ 2 s | Adaptador Directorio, circuit breaker y sesiones con TTL; arquitectura §3.5 | D; simular caída y latencia del directorio con integración real, medir disponibilidad |
| QA-03 | Cambio < 15 min, 0 archivos de código, 0 redespliegues y 0 cambios en cierres anteriores | ADR-0003, ADR-0005; catálogo versionado, vigencia mensual | Pruebas de políticas, tarifas e idempotencia; medición de tiempo y persistencia real pendiente |
| QA-04 | 0 traslapes; 100% de conflictos rechazados en pruebas concurrentes | ADR-0002; transacciones y restricciones de exclusión de PostgreSQL | Pruebas de negocio secuenciales; prueba concurrente con dos conexiones reales pendiente |
| R-01 | Contenedores Linux en infraestructura TEC | `Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` | Construir y ejecutar imágenes; V |
| R-02 | PostgreSQL 14 | `db/schema.sql`, `db/disenno.md`, Compose, ADR-0002 | Ejecutar esquema y probar restricciones/triggers; V |
| R-03 | Sin nube externa | C4 contenedores, ADR-0001 y ADR-0004; ejecución local | Comprobar que no se requieren servicios cloud en tiempo de ejecución |
| R-04 | Código abierto, sin licencias pagas | Dependencias Python y frontend, PostgreSQL, documento 02 | Revisar licencias de dependencias directas/transitivas y herramientas de despliegue; V |

## 6.3 Casos de uso críticos y pruebas

Cada poscondición y extensión documentada debe contar con una prueba en Python. Las pruebas del prototipo complementan, pero no sustituyen, las del núcleo.

### CU1 · Asignar turno

Archivo: `tests/test_asignar_turno.py`. Correspondencia exacta con el contrato final pendiente de verificar.

| Criterio del contrato | Resultado observable que debe comprobarse | Evidencia |
|---|---|---|
| Éxito | Turno con un asistente responsable, guardado una vez | Pruebas CU1 y `assignmentService.test.ts` |
| Autorización | Coordinador ajeno no modifica el laboratorio | Pruebas CU1 |
| Asistente activo | No se asigna a un asistente inactivo | Pruebas CU1 y frontend |
| Traslape | Rechazo incluso entre laboratorios y campus distintos | Pruebas CU1 y frontend |
| Tope | No excede horas de la semana domingo–sábado | Pruebas CU1 y frontend; `dates.test.ts` |
| Disponibilidad | Fuera de disponibilidad se exige aceptación explícita | Pruebas CU1 y frontend |
| Fallo | No se guarda una asignación inválida | Verificar aserción de no persistencia por extensión |

### CU2 · Reservar máquina

Pruebas del prototipo: `reservationService.test.ts` y `reservationLifecycleService.test.ts`. Implementación y pruebas Python pendientes de confirmación.

| Criterio mínimo | Resultado observable | Evidencia disponible |
|---|---|---|
| Éxito | Reserva activa asociada a estudiante y máquina, intervalo válido | Pruebas frontend de reserva |
| Máquina | Rechazo si fuera de servicio o reservada en intervalo solapado | Pruebas frontend de reserva |
| Cobertura | Rechazo si la franja no está cubierta por turno | Pruebas frontend de reserva |
| Duración | Rechazo si excede dos horas | Pruebas frontend de reserva |
| Reserva activa | Rechazo de segunda reserva activa | Pruebas frontend de reserva |
| Cuota | Rechazo si supera seis horas semanales | Pruebas frontend de reserva |
| Fallo | Sin creación de reserva ante una extensión inválida | Verificar contrato y pruebas Python finales |

### CU3 · Cerrar mes y generar archivo para Becas

Archivo: `tests/test_cerrar_mes.py`. Contrato: `04_caso_uso_cerrar_mes.md`.

| Poscondición / extensión | Evidencia Python |
|---|---|
| P1: cierre único e inmutable | `test_post_crea_cierre_y_calcula_horas_regulares_y_recargos`; `test_ext_2a_cierre_repetido_es_idempotente_e_inmutable` |
| P2: líneas y montos correctos | `test_post_crea_cierre_y_calcula_horas_regulares_y_recargos`; `test_post_usa_tarifa_vigente_del_mes_y_no_una_futura` |
| P3: archivo CSV | `test_post_genera_archivo_becas_con_formato_esperado`; `test_csv_contrato_comun_fraccion_de_recargo_y_carnet` |
| P4: persistencia y aviso por exceso | `test_ext_4a_horas_sobre_tope_semanal_quedan_registradas_sin_pago_y_avisa_a_soporte` |
| 1a: periodo no finalizado | `test_ext_1a_rechaza_cerrar_mes_en_curso_o_futuro` |
| 2a: cierre repetido | `test_ext_2a_cierre_repetido_es_idempotente_e_inmutable` |
| 3a: falta tarifa | `test_ext_3a_falla_si_no_hay_tarifa_vigente_para_categoria` |
| 3b: inconsistencia de asistencia | `test_rechaza_asistencias_traslapadas_sin_guardar_cierre`; revisar cobertura individual de asistente inexistente, salida futura y marca incompleta en adaptador |
| 4a: exceso semanal | `test_ext_4a_horas_sobre_tope_semanal_quedan_registradas_sin_pago_y_avisa_a_soporte` |
| Regresión: recargo por inicio programado | `test_recargo_depende_del_inicio_programado_no_de_la_entrada` |
| Regresión: semana entre meses | `test_tope_semanal_no_se_reinicia_al_cambiar_de_mes` |
| Regresión: precisión temporal | `test_no_redondea_duracion_antes_de_calcular_dinero` |
| Regresión: tarifa mensual | `test_vigencia_solo_desde_primer_dia_del_mes`; `test_aplica_tarifa_del_mes_liquidado_a_marca_que_cruza_medianoche` |

