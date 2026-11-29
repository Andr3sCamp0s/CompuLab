
"""Entidades del dominio relacionadas con los asistentes y su disponibilidad."""

from __future__ import annotations

from datetime import datetime, time
from decimal import Decimal
from typing import Iterable

from compulab.dominio.errores import AsistenteInvalido


class BloqueHorario:
    """
    Representa un bloque semanal de disponibilidad de un asistente.

    Numeración de días:
    domingo = 0, lunes = 1, ..., sábado = 6.
    """

    def __init__(
        self,
        dia: int,
        hora_inicio: time,
        hora_fin: time,
    ) -> None:
        if (
            not isinstance(dia, int)
            or isinstance(dia, bool)
            or not 0 <= dia <= 6
        ):
            raise AsistenteInvalido(
                "El día debe estar entre 0 (domingo) y 6 (sábado)."
            )

        if not isinstance(hora_inicio, time) or not isinstance(hora_fin, time):
            raise AsistenteInvalido(
                "Las horas del bloque deben ser valores de tipo time."
            )

        if hora_inicio.tzinfo is not None or hora_fin.tzinfo is not None:
            raise AsistenteInvalido(
                "Las horas del bloque no deben incluir zona horaria."
            )

        if hora_inicio >= hora_fin:
            raise AsistenteInvalido(
                "La hora de finalización debe ser posterior a la hora de inicio."
            )

        self._dia = dia
        self._hora_inicio = hora_inicio
        self._hora_fin = hora_fin

    @property
    def dia(self) -> int:
        return self._dia

    @property
    def hora_inicio(self) -> time:
        return self._hora_inicio

    @property
    def hora_fin(self) -> time:
        return self._hora_fin

    def contiene(self, inicio: datetime, fin: datetime) -> bool:
        """Comprueba si el bloque cubre completamente un turno."""

        if (
            not isinstance(inicio, datetime)
            or inicio.tzinfo is None
            or inicio.utcoffset() is None
        ):
            raise AsistenteInvalido(
                "La fecha de inicio debe incluir una zona horaria."
            )

        if (
            not isinstance(fin, datetime)
            or fin.tzinfo is None
            or fin.utcoffset() is None
        ):
            raise AsistenteInvalido(
                "La fecha de finalización debe incluir una zona horaria."
            )

        if fin <= inicio or inicio.date() != fin.date():
            return False

        dia_semana = (inicio.weekday() + 1) % 7

        hora_inicio = inicio.time().replace(tzinfo=None)
        hora_fin = fin.time().replace(tzinfo=None)

        return (
            dia_semana == self._dia
            and self._hora_inicio <= hora_inicio
            and self._hora_fin >= hora_fin
        )


class Asistente:
    """Representa a un estudiante que trabaja como asistente de laboratorio."""

    def __init__(
        self,
        id_asistente: str,
        activo: bool,
        tope_semanal_horas: Decimal,
        bloques_horario: Iterable[BloqueHorario],
    ) -> None:
        if not isinstance(id_asistente, str) or not id_asistente.strip():
            raise AsistenteInvalido(
                "El identificador del asistente no puede estar vacío."
            )

        if not isinstance(activo, bool):
            raise AsistenteInvalido(
                "El estado del asistente debe ser booleano."
            )

        if (
            not isinstance(tope_semanal_horas, Decimal)
            or not tope_semanal_horas.is_finite()
            or tope_semanal_horas <= Decimal("0")
        ):
            raise AsistenteInvalido(
                "El tope semanal debe ser un Decimal mayor a cero."
            )

        bloques = tuple(bloques_horario)

        if not all(isinstance(bloque, BloqueHorario) for bloque in bloques):
            raise AsistenteInvalido(
                "Todos los bloques deben ser instancias de BloqueHorario."
            )

        self._id_asistente = id_asistente.strip()
        self._activo = activo
        self._tope_semanal_horas = tope_semanal_horas
        self._bloques_horario = bloques

    @property
    def id_asistente(self) -> str:
        return self._id_asistente

    @property
    def activo(self) -> bool:
        return self._activo

    @property
    def tope_semanal_horas(self) -> Decimal:
        return self._tope_semanal_horas

    @property
    def bloques_horario(self) -> tuple[BloqueHorario, ...]:
        return self._bloques_horario

    def esta_disponible(self, inicio: datetime, fin: datetime) -> bool:
        """Indica si algún bloque declarado cubre el turno solicitado."""
        return any(
            bloque.contiene(inicio, fin)
            for bloque in self._bloques_horario
        )

    def desactivar(self) -> None:
        """Desactiva al asistente para impedir nuevas asignaciones."""
        self._activo = False

    def activar(self) -> None:
        """Activa al asistente."""
        self._activo = True
