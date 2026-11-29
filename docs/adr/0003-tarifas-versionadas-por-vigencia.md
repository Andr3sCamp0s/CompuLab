# ADR-0003 · Tarifas y recargos versionados por fecha de vigencia

**Estado:** Aceptado · **Fecha:** 2026-11-21 · **Revisión:** 2026-11-29 · **Sustituye a:** ninguno

## Contexto
- **Requerimientos (`RF-16`, `RF-18`):** Cada una de las dos categorías de asistente tiene su tarifa por hora, y los turnos que inician a las 18:00 o después, así como sábados y domingos, llevan un porcentaje de recargo.
- **Driver (`QA-03`):** Coordinación de Soporte advierte que las tarifas y el porcentaje de recargo cambian casi todos los semestres y casi nunca con anticipación. Además, un cambio de tarifa nunca debe alterar meses ya cerrados.

## Decisión
Las tarifas y porcentajes de recargo **no se queman en código**. Se modelan como registros versionados (`TarifaVigente`) con fecha de entrada en vigencia (`vigente_desde`), consultados a través del puerto `CatalogoTarifas.vigente_en(categoria, momento)`. El cierre mensual consulta la tarifa por categoría y el porcentaje global vigentes al primer día del periodo, a las 00:00 UTC−6, y conserva ambos valores en cada `LineaPago`. La vigencia operativa comienza el primer día de un mes futuro; los registros no se sobrescriben. Las tarifas de categoría y el recargo global se versionan de forma independiente en el diseño relacional. El puerto devuelve una vista combinada `TarifaVigente`.

Los límites técnicos son 999999.99 CRC por hora y recargo entre 0 y 100%, con hasta dos decimales en cada valor; la tarifa debe ser positiva.

El inicio programado del turno decide si aplica recargo (≥ 18:00 o sábado/domingo, no acumulable). Si una marca cruza el límite mensual, cada parte usa la tarifa y el porcentaje del mes al que se imputa. Se conserva una línea consolidada por asistente y periodo, incluso si hubo múltiples marcas.

## Alternativas descartadas
- **Constantes o variables de entorno en código:** Descartado porque cada ajuste semestral obligaría a editar código o reiniciar/redesplegar contenedores y dificultaría auditar con qué tarifa se calculó un mes anterior.
- **Sobrescribir una sola fila de tarifa sin historial:** Descartado porque si Coordinación de Soporte actualiza la tarifa antes de auditar el mes anterior, se perdería el valor histórico y cualquier consulta posterior sería inconsistente.

- **Vigencia a mitad del mes:** Descartada en esta entrega porque exigiría dividir las líneas por versión de tarifa o eliminar la tarifa única del reporte. Se prioriza un contrato mensual simple, auditable y coherente con el esquema SQL. El costo es que un ajuste solicitado a mitad de mes entra en vigor el mes siguiente como mínimo.

## Consecuencias
- **Positivas (+):** Permite registrar cambios de `QA-03` sin tocar código ni redesplegar (tiempo objetivo no medido) y garantiza trazabilidad histórica de cada monto pagado.
- **Negativas (-):** Exige validar que siempre exista al menos una tarifa vigente para el periodo a cerrar (manejado explícitamente mediante el error tipificado `TarifaNoEncontrada`).
