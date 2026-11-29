"""Adaptador de exportación para el archivo mensual que recibe la Oficina de Becas."""

from __future__ import annotations

import csv
import io
from decimal import Decimal, ROUND_HALF_UP

from compulab.dominio.liquidacion import LineaPago


def _texto_seguro(valor: str) -> str:
    if valor.lstrip().startswith(("=", "+", "-", "@")) or valor.startswith(("\t", "\r", "\n")):
        return "'" + valor
    return valor


def _numero(valor: Decimal) -> str:
    return format(valor.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP), ".2f")


class ExportadorBecasCSV:
    """Capa anticorrupción que formatea el cierre según el contrato CSV propuesto para Becas/Planilla."""

    ENCABEZADO = (
        "periodo",
        "carne",
        "nombre",
        "categoria",
        "horas_regulares",
        "horas_con_recargo",
        "horas_sobre_tope_sin_pago",
        "tarifa_hora_crc",
        "porcentaje_recargo",
        "monto_pagar_crc",
    )

    def generar_archivo(
        self, anno: int, mes: int, lineas: tuple[LineaPago, ...]
    ) -> str:
        filas: list[str] = []
        def agregar_fila(campos: tuple[str, ...]) -> None:
            # CRLF para que csv.writer también escape CR dentro de los campos;
            # solo se normaliza el terminador de cada registro a LF.
            buffer = io.StringIO(newline="")
            csv.writer(buffer, lineterminator="\r\n").writerow(campos)
            filas.append(buffer.getvalue().removesuffix("\r\n") + "\n")

        agregar_fila(self.ENCABEZADO)
        periodo = f"{anno}-{mes:02d}"
        for linea in sorted(lineas, key=lambda l: (l.carne, l.id_asistente)):
            agregar_fila(
                (
                    periodo,
                    _texto_seguro(linea.carne),
                    _texto_seguro(linea.nombre),
                    linea.categoria.value,
                    _numero(linea.horas_regulares),
                    _numero(linea.horas_con_recargo),
                    _numero(linea.horas_sobre_tope_sin_pago),
                    _numero(linea.tarifa_aplicada),
                    _numero(linea.porcentaje_recargo * 100),
                    _numero(linea.monto_total),
                )
            )
        return "".join(filas)
