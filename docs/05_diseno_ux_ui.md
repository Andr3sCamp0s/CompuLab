# 5. Descripción y justificación del diseño UX/UI

## 5.1 Detalle del proyecto y alcance

La idea de este sistema es buscar centralizar la administración de cuatro laboratorios distribuidos en dos campus. La interfaz sustituye la dispersión de información entre hojas de cálculo, correos y mensajería por espacios de trabajo diferenciados según las responsabilidades de cada usuario. 

Los detalles que se priorizaron son los mencionados en las instrucciones del proyetco, los cuales son, que el estudiante pueda reservar sin conocer el proceso administrativo, que el asistente pueda registrar su jornada desde el celular y que los coordinadores puedan identificar situaciones que requieren intervención.

El entregable es un prototipo web interactivo con datos simulados. El enunciado permite que el frontend no esté conectado a la base de datos. Los tres casos de uso críticos tienen contratos y pruebas en el núcleo ejecutable.

## 5.2 Usuarios y organización de la navegación

| Actor | Necesidad principal | Opciones del menú | Justificación |
|---|---|---|---|
| Estudiante | Encontrar y utilizar una máquina, además, conocer sus reservas y postulaciones. | Inicio, Reservar máquina, Mis reservas, Convocatorias. | Reduce las opciones administrativas y facilita las acciones frecuentes (mayor simplicidad y orden) |
| Asistente estudiantil | Registrar horas reales, conocer y ofrecer turnos, gestionar averías. | Mi jornada, Mis turnos, Ofertas de turno, Máquinas. | Prioriza la jornada y permite consultar responsabilidades sin recorrer otros módulos. |
| Coordinador de laboratorio | Mantener la cobertura de su laboratorio y resolver incidencias. | Resumen, Horario semanal, Cambios de turno, Máquinas, Incidencias. | Restringe el espacio de trabajo al ámbito del laboratorio autorizado. |
| Coordinador de soporte | Supervisar todos los laboratorios, reclutar y liquidar pagos. | Resumen, Horarios, Cambios de turno, Laboratorios, Máquinas, Incidencias, Reclutamiento, Liquidación, Tarifas y políticas. | Agrupa tareas operativas y administrativas; permite detectar excepciones globales. |

Las 22 opciones distribuidas entre los cuatro perfiles no representan 22 pantallas independientes: algunos componentes se reutilizan con distinto alcance. El menú se define en `frontend/src/config/navigation.ts`; `App.tsx` selecciona la pantalla según el perfil y la opción activa. El selector de perfil del encabezado permite demostrar los flujos sin iniciar sesión en el directorio institucional. No es un mecanismo de autenticación ni una garantía de seguridad en producción.

```mermaid
flowchart TD
    P[Perfil de demostración] --> E[Estudiante]
    P --> A[Asistente]
    P --> L[Coordinación de laboratorio]
    P --> S[Coordinación de soporte]
    E --> ER[Reservas y convocatorias]
    A --> AS[Jornada, turnos y máquinas]
    L --> LH[Horario, cambios e incidencias de su laboratorio]
    S --> SG[Supervisión global, reclutamiento y liquidación]
```

## 5.3 Sistema visual y componentes

Se utiliza React con TypeScript, HeroUI, Tailwind CSS, iconos Lucide y gráficos Recharts. La reutilización de componentes evita definir estilos y comportamientos diferentes para acciones equivalentes. Las decisiones de presentación se centralizan en `frontend/src/index.css` y en componentes comunes.

| Elemento | Implementación | Justificación |
|---|---|---|
| Color principal | `#2457D6` | Identifica acciones principales y navegación activa. |
| Fondo y superficies | `#F5F7FB` y `#FFFFFF` | Separa el espacio de trabajo de formularios, tarjetas y tablas. |
| Texto y texto secundario | `#17253B` y `#64748B` | Diferencia información principal de detalles complementarios. |
| Estados semánticos | Éxito `#30BD63`, advertencia `#F3D13C`, peligro `#CF0202` | Refuerzan la identificación de estados; se acompañan de texto, no solo color. |
| Tipografía y forma | Inter con alternativas del sistema; radio base `0.75rem` | Mantiene una apariencia consistente y legible. |
| `PageHeader`, `StatCard`, `StatusChip` | Encabezados, indicadores y etiquetas comunes | Reduce inconsistencias y facilita el mantenimiento. |
| `MainLayout`, `Header`, `Sidebar` | Estructura compartida de navegación | Mantiene la orientación al cambiar de módulo. |

## 5.4 Principios de usabilidad aplicados

| Principio | Aplicación en CompuLab | Razón |
|---|---|---|
| Visibilidad del estado | Etiquetas, cuota de reservas, carga semanal, jornada y estado del cierre. | Permite conocer las consecuencias de una operación sin consultar otro módulo. |
| Correspondencia con el trabajo real | Laboratorio, campus, turno, máquina, carné y liquidación como términos de interfaz. | Evita traducir conceptos administrativos a términos técnicos. |
| Prevención de errores | Validación de horarios, topes, disponibilidad, cobertura y permisos; confirmaciones antes de operaciones relevantes. | Evita que la interfaz acepte datos contrarios a las reglas del negocio. |
| Control del usuario | Posibilidad de cancelar formularios antes de confirmar y retirar ofertas cuando corresponda. | Evita comprometer cambios por una selección accidental. |
| Consistencia | Menú, encabezados, tarjetas, estados y botones reutilizados. | Disminuye el esfuerzo de aprendizaje entre módulos. |
| Reconocimiento antes que memoria | Calendarios, filtros, resumen de selección y restricciones visibles. | El usuario no necesita recordar horarios o cuotas para cada operación. |
| Recuperación de errores | Mensajes de validación y explicación de operaciones rechazadas. | Orienta la corrección sin modificar el estado cuando falla una operación. |

El control del usuario no implica poder deshacer cualquier operación: un cierre mensual definitivo no se revierte y reparar una máquina no reactiva automáticamente sus reservas canceladas. Estas restricciones responden al dominio y deben comunicarse antes de confirmar.

## 5.5 Flujos de los tres casos de uso críticos

### CU1 · Asignar un turno a un asistente

**Actor:** coordinador de laboratorio o coordinador de soporte. **Pantalla:** Horario semanal / Horarios.

1. El coordinador consulta la semana y selecciona el laboratorio dentro de su alcance.
2. Abre el formulario de asignación, indica fecha, horas y asistente.
3. Consulta la carga semanal proyectada y las advertencias de disponibilidad.
4. Si el bloque está fuera de la disponibilidad declarada, registra la aceptación explícita previa del asistente; el prototipo no obtiene esa aceptación de un canal externo.
5. Confirma la asignación. El servicio comprueba permisos, actividad del asistente, traslapes, tope semanal y disponibilidad.
6. El calendario refleja el nuevo responsable o presenta el motivo del rechazo sin aplicar una asignación inválida.

**Justificación:** presentar la semana y la carga antes de confirmar reduce la necesidad de consultar manualmente otros horarios. El control de aceptación distingue una excepción consentida de una asignación ordinaria. Los bloques sin asignar representan necesidades de cobertura, no una asignación válida sin responsable.

### CU2 · Reservar una máquina

**Actor:** estudiante. **Pantalla:** Reservar máquina.

1. Selecciona campus, laboratorio, fecha e intervalo.
2. Consulta la cuota semanal y las máquinas disponibles para esa franja.
3. Selecciona un equipo y revisa el resumen de la reserva.
4. Confirma; el servicio verifica cobertura, disponibilidad, duración máxima de dos horas, máximo de una reserva activa y seis horas semanales.
5. Recibe una confirmación o una explicación de la restricción incumplida.
6. En Mis reservas consulta el estado, registra el uso según las opciones del prototipo y recibe avisos ante cancelaciones. El reloj simulado permite representar la liberación por ausencia después del plazo de quince minutos.

**Justificación:** la selección progresiva evita ofrecer equipos sin contexto temporal. La cuota visible reduce intentos inválidos. La cuadrícula de máquinas facilita distinguir disponibilidad y selección, mientras el resumen permite verificar la decisión antes de confirmar.

### CU3 · Cerrar el mes y generar archivo para Becas

**Actor:** coordinador de soporte; el planificador es el actor temporal del diseño definitivo. **Pantalla:** Liquidación.

1. Selecciona el periodo y consulta la vista previa de horas ordinarias, con recargo, excedentes e importes.
2. Revisa las incidencias y las condiciones de elegibilidad del cierre.
3. Solicita el cierre y confirma expresamente su carácter definitivo.
4. El servicio genera la liquidación y conserva el resultado cerrado.
5. Consulta o descarga el archivo CSV sin recalcular un periodo ya cerrado.

**Justificación:** separar la vista previa de la confirmación evita confundir una estimación con una liquidación definitiva. Las horas excedentes se muestran separadas porque deben quedar registradas sin remuneración. El archivo constituye una salida de integración, no un pago efectivo.

**Evidencia:** El contrato de referencia se encuentra en [CU3](04_caso_uso_cerrar_mes.md), [ADR-0003](adr/0003-tarifas-versionadas-por-vigencia.md) y [ADR-0005](adr/0005-cierre-mensual-inmutable-idempotente.md). La interfaz emplea categorías A/B; el contrato común de exportación define su correspondencia con las categorías del núcleo. Debe comprobarse que el CSV final del repositorio respete ese contrato.

## 5.6 Diseño de los flujos complementarios

| Área | Interacción prevista o representada | Justificación |
|---|---|---|
| Reclutamiento | Convocatorias, postulación, entrevistas y decisiones de admisión/rechazo. | Organiza la información según las etapas de selección. |
| Cambios de turno | Ofrecer, tomar, retirar y resolver solicitudes; distinguir oferta tomada de cambio aprobado. | Evita considerar transferida una responsabilidad antes de la aprobación. |
| Asistencia | Jornada actual, próxima jornada, entrada/salida, horas y registro histórico. | Prioriza una acción frecuente que se realiza desde el celular. |
| Máquinas | Consultar disponibilidad, reportar avería según permisos y registrar reparación. | Comunica el efecto operativo y las reservas afectadas. |
| Incidencias y reportes | Filtros semanales, turnos sin cobertura, averías, utilización y avisos. | Permite priorizar excepciones sin revisar todos los registros manualmente. |
| Tarifas | Registrar importes y recargos con vigencia; condiciones de horario fijas. | Separa parámetros económicos de reglas obligatorias del dominio. |

El diseño contempla también renuncia/baja y modificación del tope semanal de Becas (RF-05 y RF-06). No se presentan como funcionalidades completas del prototipo sin verificar su implementación. El enunciado exige diseñar estos procesos, pero no programarlos de punta a punta en esta entrega.

## 5.7 Adaptación a dispositivos y accesibilidad

El asistente debe marcar desde el celular en la puerta del laboratorio. Por ello se mantiene una interfaz adaptable: el menú lateral de escritorio se sustituye en pantallas pequeñas por un diálogo de navegación, el contenido puede redistribuirse y las acciones principales de jornada se mantienen identificables. La estructura base admite un ancho mínimo de 320 px. La navegación móvil utiliza un `dialog` nativo con etiqueta accesible; el botón de apertura tiene un nombre explícito y un tamaño de 48 px.

La implementación incluye foco visible, respeto de la preferencia de movimiento reducido, etiquetas de formularios, identificación de la página activa mediante `aria-current`, mensajes con `role="alert"` o `role="status"` en flujos relevantes y descripción textual del gráfico de horas de liquidación. Los iconos decorativos se ocultan de tecnologías de asistencia en los componentes inspeccionados. Estas medidas buscan facilitar navegación por teclado y lectura de estados, sin depender exclusivamente del color.

No se afirma cumplimiento integral de WCAG, ni que todas las pantallas hayan sido evaluadas con usuarios o lectores de pantalla. Se recomienda comprobar contraste de las combinaciones semánticas, orden de foco, tamaños táctiles, lectura de errores y desbordamiento de calendarios/tablas en dispositivos pequeños. La interfaz adaptable no implica una aplicación móvil nativa ni registro de presencia mediante geolocalización.

## 5.8 Separación entre interfaz y reglas de negocio

```mermaid
flowchart LR
    U[Usuario] --> V[Páginas y componentes React]
    V --> S[Servicios y selectores TypeScript]
    V --> C[DemoProvider / useDemo]
    S --> D[Tipos y estado de dominio del prototipo]
    C --> M[Datos simulados y reloj]
    S --> V
```

Las páginas recopilan datos y presentan resultados; los servicios realizan validaciones y transiciones sobre el estado simulado; los selectores obtienen información derivada para las vistas. `DemoProvider` centraliza el estado y permite actualizaciones funcionales y reinicio. Así, una avería puede afectar una reserva visible desde otro perfil sin mantener copias independientes en cada pantalla. El reloj simulado permite reproducir escenarios temporales sin esperar tiempo real.

La separación facilita pruebas de reglas sin renderizar la interfaz. En el sistema definitivo, la autenticación, autorización, persistencia y concurrencia se deben garantizar en el núcleo y sus adaptadores; las restricciones visuales no constituyen por sí solas una barrera de seguridad. El prototipo no demuestra alta disponibilidad, rendimiento bajo carga ni integración real con PostgreSQL, el directorio institucional o Becas.

## 5.9 Relación con los requerimientos

Los identificadores corresponden al [catálogo de requerimientos](01_requerimientos_contexto_alcance.md). Esta tabla vincula la experiencia de usuario con el diseño; no reemplaza la matriz de trazabilidad de contratos, componentes y pruebas del núcleo.

| Requerimientos | Evidencia UX/UI |
|---|---|
| RF-01 a RF-04 | Convocatorias y reclutamiento. |
| RF-05 y RF-06 | Diseño pendiente de verificar como flujo completo de baja y modificación de tope. |
| RF-07 y RF-08 | Horario semanal, formulario de asignación y alcance por perfil. |
| RF-09 | Ofertas de turno y cambios de turno. |
| RF-10 y RF-11 | Mi jornada, horario semanal e incidencias. |
| RF-12 y RF-13 | Reserva, cuota semanal, Mis reservas y avisos simulados. |
| RF-14 y RF-15 | Máquinas, historial de averías y reporte semanal de utilización. |
| RF-16 y RF-17 | Vista previa de liquidación, incidencias y confirmación de cierre. |
| RF-18 | Tarifas y políticas, descarga CSV según contrato propuesto. |

## 5.10 Validación y evidencia visual para la entrega

Se propone ejecutar los siguientes recorridos manuales sobre la versión final. Se deben conservar capturas reales del prototipo; no se presentan diseños ilustrativos como evidencia de ejecución ni se atribuyen resultados a usuarios que no participaron en una prueba.

| Escenario | Resultado esperado | Captura sugerida |
|---|---|---|
| CU1: asignación válida y rechazo por traslape o tope | Calendario actualizado solo en el escenario válido; mensaje explicativo en el inválido. | Horario semanal y formulario con carga proyectada. |
| CU2: reserva válida y rechazo por cuota/cobertura | Confirmación y estado de reserva; rechazo sin cambios inválidos. | Cuadrícula de máquinas y cuota. |
| CU3: vista previa y cierre | Desglose de horas, confirmación definitiva y CSV recuperable. | Liquidación antes y después del cierre. |
| Jornada móvil | Entrada/salida identificables y navegación accesible en ancho reducido. | Mi jornada en vista de 390 px. |
| Avería y reparación | Cancelación y aviso al estudiante; historial conservado tras reparar. | Máquinas, Mis reservas y reporte semanal. |
| Restricción por perfil | Coordinador de laboratorio limitado a su alcance; soporte con visión global. | Menús y filtros de ambos perfiles. |

## 5.11 Conclusión

El diseño UX/UI de CompuLab busca reducir el esfuerzo necesario para realizar las tareas frecuentes y prevenir errores antes de que afecten la cobertura, la disponibilidad de máquinas o las liquidaciones. La organización por perfiles, los estados visibles, las confirmaciones y la separación entre presentación y servicios permiten representar los cuatro procesos del sistema mediante una interfaz coherente. La prioridad no es únicamente presentar información, sino facilitar decisiones correctas dentro de las restricciones del dominio. El alcance simulado permite validar recorridos y reglas sin atribuir al prototipo capacidades de integración o despliegue que corresponden a etapas posteriores.
