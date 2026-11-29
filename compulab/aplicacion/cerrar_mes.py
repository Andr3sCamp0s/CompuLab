"""Controlador del caso de uso CU-3: Cerrar el mes y generar archivo para Becas."""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal

from compulab.dominio.errores import (
    CierreInvalido,
    PeriodoNoFinalizado,
    TarifaNoEncontrada,
)
from compulab.dominio.liquidacion import (
    CERO,
    AsistenteLiquidacion,
    CierreMensual,
    LineaPago,
    MarcaAsistencia,
    PoliticaRecargo,
    ZONA_CR,
    inicio_semana_domingo,
    segundos_entre,
    SEGUNDOS_POR_HORA,
)
from compulab.dominio.puertos import (
    CatalogoTarifas,
    ExportadorBecas,
    Notificador,
    Reloj,
    RepositorioAsistentesLiquidacion,
    RepositorioCierres,
    RepositorioMarcas,
)

DESTINATARIO_SOPORTE = "coordinacion-soporte"


class CerrarMes:
    """Realiza el caso de uso «Cerrar el mes y generar archivo para Becas»."""

    def __init__(
        self,
        marcas: RepositorioMarcas,
        asistentes: RepositorioAsistentesLiquidacion,
        tarifas: CatalogoTarifas,
        cierres: RepositorioCierres,
        exportador: ExportadorBecas,
        reloj: Reloj,
        notificador: Notificador,
        politica_recargo: PoliticaRecargo | None = None,
    ) -> None:
        self._marcas = marcas
        self._asistentes = asistentes
        self._tarifas = tarifas
        self._cierres = cierres
        self._exportador = exportador
        self._reloj = reloj
        self._notificador = notificador
        self._politica_recargo = politica_recargo or PoliticaRecargo()

    def ejecutar(self, anno: int, mes: int) -> CierreMensual:
        """Consolida horas reales del mes, calcula pagos y genera el archivo para Becas."""
        if not (2000 <= anno <= 9998) or not (1 <= mes <= 12):
            raise CierreInvalido(f"Periodo inválido: {anno}-{mes:02d}.")

        ahora = self._reloj.ahora()
        if ahora.tzinfo is None or ahora.utcoffset() is None:
            raise CierreInvalido("El reloj institucional debe incluir zona horaria.")
        ahora = ahora.astimezone(ZONA_CR)
        # paso 1: verificar que el periodo solicitado ya concluyó
        if (ahora.year, ahora.month) <= (anno, mes):  # ext 1a
            raise PeriodoNoFinalizado(
                f"El mes {anno}-{mes:02d} todavía no ha finalizado."
            )

        # paso 2: idempotencia e inmutabilidad — si ya existe cierre, se devuelve intacto
        existente = self._cierres.por_periodo(anno, mes)
        if existente is not None:  # ext 2a
            return existente

        # paso 3: obtener asistentes y marcas reales del mes
        asistentes_por_id = {
            a.id_asistente: a for a in self._asistentes.listar_para_liquidacion()
        }
        inicio_mes = datetime(anno, mes, 1, tzinfo=ZONA_CR)
        fin_mes = datetime(anno + (mes == 12), mes % 12 + 1, 1, tzinfo=ZONA_CR)
        inicio_calculo = datetime.combine(inicio_semana_domingo(inicio_mes.date()), inicio_mes.time(), tzinfo=ZONA_CR)
        marcas_mes = self._marcas.en_rango(inicio_calculo, fin_mes)
        marcas_por_asistente: dict[str, list[MarcaAsistencia]] = defaultdict(list)
        for marca in marcas_mes:
            if marca.salida > ahora:
                raise CierreInvalido("Una marca tiene salida posterior al reloj institucional.")
            marcas_por_asistente[marca.id_asistente].append(marca)

        fecha_referencia = inicio_mes
        lineas: list[LineaPago] = []
        recargo_global: Decimal | None = None

        # paso 4: consolidar horas por semana, aplicar tope semanal, recargos y tarifa vigente
        for id_asistente in sorted(marcas_por_asistente.keys()):
            asistente = asistentes_por_id.get(id_asistente)
            if not any(m.entrada < fin_mes and m.salida > inicio_mes for m in marcas_por_asistente[id_asistente]):
                continue
            if asistente is None:
                raise CierreInvalido(f"Asistente inexistente: {id_asistente}.")
            tarifa = self._tarifas.vigente_en(asistente.categoria, fecha_referencia)
            if tarifa is None:  # ext 3a
                raise TarifaNoEncontrada(
                    f"No hay tarifa vigente para {asistente.categoria.value} en {anno}-{mes:02d}."
                )

            if recargo_global is not None and tarifa.porcentaje_recargo != recargo_global:
                raise CierreInvalido("Las categorías tienen porcentajes de recargo incompatibles.")
            recargo_global = tarifa.porcentaje_recargo

            seg_reg, seg_rec, seg_exceso = self._clasificar_horas_mes(
                asistente, marcas_por_asistente[id_asistente], inicio_calculo, inicio_mes, fin_mes
            )
            monto = tarifa.calcular_monto_desde_segundos(seg_reg, seg_rec)
            lineas.append(
                LineaPago(
                    id_asistente=asistente.id_asistente,
                    carne=asistente.carne,
                    nombre=asistente.nombre,
                    categoria=asistente.categoria,
                    horas_regulares=seg_reg / SEGUNDOS_POR_HORA,
                    horas_con_recargo=seg_rec / SEGUNDOS_POR_HORA,
                    horas_sobre_tope_sin_pago=seg_exceso / SEGUNDOS_POR_HORA,
                    tarifa_aplicada=tarifa.tarifa_hora,
                    porcentaje_recargo=tarifa.porcentaje_recargo,
                    monto_total=monto,
                )
            )

        lineas_inmutables = tuple(lineas)

        # paso 5: generar el archivo en el formato que acepta la Oficina de Becas
        archivo_becas = self._exportador.generar_archivo(anno, mes, lineas_inmutables)

        # paso 6: persistir el cierre mensual inmutable
        cierre = CierreMensual(
            id_cierre=f"CIERRE-{anno}-{mes:02d}",
            anno=anno,
            mes=mes,
            emitido_en=ahora,
            lineas=lineas_inmutables,
            contenido_archivo_becas=archivo_becas,
        )
        self._cierres.guardar(cierre)

        # paso 7: avisar a Coordinación de Soporte si hubo horas sobre el tope semanal
        for linea in cierre.asistentes_con_exceso_tope():  # ext 4a
            self._notificador.notificar(
                destinatario=DESTINATARIO_SOPORTE,
                asunto=f"Horas sobre tope semanal en cierre {anno}-{mes:02d}",
                mensaje=(
                    f"El asistente {linea.nombre} ({linea.carne}) registró "
                    f"{linea.horas_sobre_tope_sin_pago:.2f} horas por encima de su tope semanal; "
                    f"quedaron registradas sin pago."
                ),
            )

        return cierre

    def _clasificar_horas_mes(
        self,
        asistente: AsistenteLiquidacion,
        marcas: list[MarcaAsistencia],
        inicio_calculo: datetime,
        inicio_mes: datetime,
        fin_mes: datetime,
    ) -> tuple[Decimal, Decimal, Decimal]:
        """Consume el tope cronológicamente, incluyendo la parte previa al mes."""
        acumulado: dict[date, Decimal] = defaultdict(lambda: CERO)
        regulares = recargo = exceso = CERO
        salida_previa = None
        for marca in sorted(marcas, key=lambda m: (m.entrada, m.id_marca)):
            cursor = max(marca.entrada, inicio_calculo)
            fin = min(marca.salida, fin_mes)
            if cursor >= fin:
                continue
            if salida_previa is not None and cursor < salida_previa:
                raise CierreInvalido("Existen marcas de asistencia traslapadas.")
            salida_previa = fin
            while cursor < fin:
                semana = inicio_semana_domingo(cursor.date())
                fin_semana = datetime.combine(semana + timedelta(days=7), inicio_mes.time(), tzinfo=ZONA_CR)
                # Separa también al inicio del mes: lo anterior consume tope pero no se exporta.
                limite = min(fin, fin_semana, inicio_mes if cursor < inicio_mes else fin_mes)
                duracion = segundos_entre(cursor, limite)
                pagables = min(duracion, max(CERO, asistente.tope_semanal_horas * SEGUNDOS_POR_HORA - acumulado[semana]))
                acumulado[semana] += duracion
                if cursor >= inicio_mes:
                    if marca.es_con_recargo(self._politica_recargo):
                        recargo += pagables
                    else:
                        regulares += pagables
                    exceso += duracion - pagables
                cursor = limite
        return regulares, recargo, exceso
