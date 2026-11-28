
"""Modelos de dominio para disponibilidad de asistentes y turnos de laboratorio."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from decimal import Decimal
from typing import Iterable

from compulab.dominio.errores import TurnoInvalido

def inicio_semana_domingo(fecha: date) -> date:
    """Devuelve el domingo correspondiente a la semana de una fecha."""
    return fecha - timedelta(days=(fecha.weekday() + 1) % 7)

def _validar_texto(valor: str, campo: str) -> str:
    if not isinstance(valor, str) or not valor.strip():
        raise TurnoInvalido(f"{campo} no puede estar vacío.")
    return valor.strip()


def _validar_fecha_con_zona(valor: datetime, campo: str) -> None:
    if not isinstance(valor, datetime) or valor.tzinfo is None or valor.utcoffset() is None:
        raise TurnoInvalido(f"{campo} debe incluir una zona horaria explícita.")


class HorarioDisponibilidad:
    """
    Bloque semanal en el que un asistente indicó que puede trabajar.

    dia utiliza la convención de Python:
    lunes = 0, martes = 1, ..., domingo = 6.
    """

    def __init__(self, dia: int, hora_inicio: time, hora_fin: time) -> None:
        if not isinstance(dia, int) or isinstance(dia, bool) or not 0 <= dia <= 6:
            raise TurnoInvalido("El día debe estar entre 0 (domingo) y 6 (sábado).")

        if not isinstance(hora_inicio, time) or not isinstance(hora_fin, time):
            raise TurnoInvalido("Las horas de disponibilidad deben ser valores time.")

        if hora_inicio.tzinfo is not None or hora_fin.tzinfo is not None:
            raise TurnoInvalido("Las horas de disponibilidad no deben incluir zona horaria.")

        if hora_inicio >= hora_fin:
            raise TurnoInvalido("La hora de fin debe ser posterior a la hora de inicio.")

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
        """Indica si el bloque cubre completamente el turno solicitado."""
        _validar_fecha_con_zona(inicio, "inicio")
        _validar_fecha_con_zona(fin, "fin")

        if fin <= inicio or inicio.date() != fin.date():
            return False

        return (
            (inicio.weekday() + 1) % 7 == self._dia
            and self._hora_inicio <= inicio.time().replace(tzinfo=None)
            and self._hora_fin >= fin.time().replace(tzinfo=None)
        )


class AsistenteHorario:
    """Información del asistente necesaria para validar asignaciones de turnos."""

    def __init__(
        self,
        id_asistente: str,
        activo: bool,
        tope_semanal_horas: Decimal,
        disponibilidades: Iterable[HorarioDisponibilidad],
    ) -> None:
        self._id_asistente = _validar_texto(id_asistente, "id_asistente")

        if not isinstance(activo, bool):
            raise TurnoInvalido("El estado activo del asistente debe ser booleano.")

        if (
            not isinstance(tope_semanal_horas, Decimal)
            or not tope_semanal_horas.is_finite()
            or tope_semanal_horas <= Decimal("0")
        ):
            raise TurnoInvalido("El tope semanal debe ser un Decimal mayor a cero.")

        bloques = tuple(disponibilidades)
        if not all(isinstance(b, HorarioDisponibilidad) for b in bloques):
            raise TurnoInvalido("Todas las disponibilidades deben ser HorarioDisponibilidad.")

        self._activo = activo
        self._tope_semanal_horas = tope_semanal_horas
        self._disponibilidades = bloques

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
    def disponibilidades(self) -> tuple[HorarioDisponibilidad, ...]:
        return self._disponibilidades

    def esta_disponible(self, inicio: datetime, fin: datetime) -> bool:
        """Comprueba si al menos un bloque declarado cubre el turno completo."""
        return any(bloque.contiene(inicio, fin) for bloque in self._disponibilidades)


class Turno:
    """Turno concreto de trabajo en un laboratorio."""

    def __init__(
        self,
        id_turno: str,
        id_laboratorio: str,
        inicio: datetime,
        fin: datetime,
        id_asistente: str | None = None,
        requiere_reasignacion: bool = False,
    ) -> None:
        self._id_turno = _validar_texto(id_turno, "id_turno")
        self._id_laboratorio = _validar_texto(id_laboratorio, "id_laboratorio")
        _validar_fecha_con_zona(inicio, "inicio")
        _validar_fecha_con_zona(fin, "fin")

        if fin <= inicio:
            raise TurnoInvalido("El fin del turno debe ser posterior al inicio.")

        if inicio.date() != fin.date():
            raise TurnoInvalido("Un turno no puede extenderse a otro día.")

        if id_asistente is not None:
            id_asistente = _validar_texto(id_asistente, "id_asistente")

        if not isinstance(requiere_reasignacion, bool):
            raise TurnoInvalido("requiere_reasignacion debe ser booleano.")

        self._id_turno = id_turno.strip()
        self._id_laboratorio = id_laboratorio.strip()
        self._inicio = inicio
        self._fin = fin
        self._id_asistente = id_asistente
        self._disponible = False
        self._requiere_reasignacion = requiere_reasignacion
        self._id_asistente_propuesto: str | None = None
        self._activo = True

    @property
    def id_turno(self) -> str:
        return self._id_turno

    @property
    def id_laboratorio(self) -> str:
        return self._id_laboratorio

    @property
    def inicio(self) -> datetime:
        return self._inicio

    @property
    def fin(self) -> datetime:
        return self._fin

    @property
    def id_asistente(self) -> str | None:
        return self._id_asistente

    @property
    def disponible(self) -> bool:
        return self._disponible

    @property
    def requiere_reasignacion(self) -> bool:
        return self._requiere_reasignacion

    @property
    def id_asistente_propuesto(self) -> str | None:
        return self._id_asistente_propuesto

    @property
    def activo(self) -> bool:
        return self._activo

    @property
    def duracion_horas(self) -> Decimal:
        segundos = Decimal(str((self._fin - self._inicio).total_seconds()))
        return segundos / Decimal("3600")

    def inicio_semana(self) -> date:
        """Devuelve el domingo que inicia la semana del turno."""
        return inicio_semana_domingo(self._inicio.date())

    def se_traslapa_con(self, otro: Turno) -> bool:
        """Dos turnos se traslapan si comparten algún instante de tiempo."""
        return self._inicio < otro.fin and otro.inicio < self._fin

    def publicar_oferta(self, ahora: datetime) -> None:
        """Publica el turno para que otro asistente del mismo laboratorio lo solicite."""
        _validar_fecha_con_zona(ahora, "ahora")

        if not self._activo:
            raise TurnoInvalido("No se puede ofrecer un turno inactivo.")

        if self._id_asistente is None:
            raise TurnoInvalido("Solo se puede ofrecer un turno que tenga un asistente asignado.")

        if self._disponible:
            raise TurnoInvalido("El turno ya se encuentra publicado.")

        if ahora >= self._inicio - timedelta(hours=24):
            raise TurnoInvalido(
                "La oferta debe publicarse antes de las 24 horas previas al turno."
            )

        self._disponible = True
        self._id_asistente_propuesto = None

    def retirar_oferta(self) -> None:
        """Retira una oferta siempre que ningún asistente la haya solicitado."""
        if not self._disponible:
            raise TurnoInvalido("El turno no tiene una oferta activa.")

        if self._id_asistente_propuesto is not None:
            raise TurnoInvalido(
                "No se puede retirar la oferta mientras exista una solicitud pendiente."
            )

        self._disponible = False

    def solicitar_reasignacion(self, id_asistente: str) -> None:
        """Registra al primer asistente que solicita tomar el turno."""
        id_asistente = _validar_texto(id_asistente, "id_asistente")

        if not self._disponible:
            raise TurnoInvalido("El turno no está disponible para reasignación.")

        if id_asistente == self._id_asistente:
            raise TurnoInvalido("El asistente actual no puede solicitar su propio turno.")

        if self._id_asistente_propuesto is not None:
            raise TurnoInvalido("Otro asistente ya solicitó este turno.")

        self._id_asistente_propuesto = id_asistente

    def aprobar_reasignacion(self) -> None:
        """El coordinador aprueba el cambio y asigna el turno al solicitante."""
        if not self._disponible or self._id_asistente_propuesto is None:
            raise TurnoInvalido("No existe una solicitud pendiente de aprobación.")

        self._id_asistente = self._id_asistente_propuesto
        self._id_asistente_propuesto = None
        self._disponible = False
        self._requiere_reasignacion = False

    def rechazar_reasignacion(self) -> None:
        """Rechaza la solicitud y mantiene la oferta disponible."""
        if self._id_asistente_propuesto is None:
            raise TurnoInvalido("No existe una solicitud pendiente.")

        self._id_asistente_propuesto = None

    def dejar_sin_asistente(self) -> None:
        """Registra que el turno quedó sin cobertura y requiere reasignación."""
        self._id_asistente = None
        self._id_asistente_propuesto = None
        self._disponible = False
        self._requiere_reasignacion = True

    def asignar_asistente(self, id_asistente: str) -> None:
        """Asigna directamente un asistente a un turno sin cobertura."""
        id_asistente = _validar_texto(id_asistente, "id_asistente")

        if not self._activo:
            raise TurnoInvalido("No se puede asignar un turno inactivo.")

        if self._id_asistente is not None:
            raise TurnoInvalido("El turno ya tiene un asistente asignado.")

        self._id_asistente = id_asistente
        self._requiere_reasignacion = False
