
"""Entidades de dominio relacionadas con máquinas y reservas."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from compulab.dominio.errores import (
    DuracionReservaExcedida,
    MaquinaFueraDeServicio,
    ReservaInvalida,
)


def _validar_texto(valor: str, campo: str) -> str:
    """Valida que un identificador sea un texto no vacío."""

    if not isinstance(valor, str) or not valor.strip():
        raise ReservaInvalida(f"{campo} no puede estar vacío.")

    return valor.strip()


def _validar_fecha_con_zona(valor: datetime, campo: str) -> None:
    """Verifica que una fecha incluya información de zona horaria."""

    if (
        not isinstance(valor, datetime)
        or valor.tzinfo is None
        or valor.utcoffset() is None
    ):
        raise ReservaInvalida(
            f"{campo} debe incluir una zona horaria explícita."
        )


def _validar_estado(estado_reserva_id: int) -> int:
    """Valida el identificador del estado de una reserva."""

    if (
        isinstance(estado_reserva_id, bool)
        or not isinstance(estado_reserva_id, int)
        or estado_reserva_id <= 0
    ):
        raise ReservaInvalida(
            "El identificador del estado debe ser un entero positivo."
        )

    return estado_reserva_id


class Maquina:
    """Representa una máquina perteneciente a un laboratorio."""

    def __init__(
        self,
        id_maquina: str,
        id_laboratorio: str,
        en_servicio: bool = True,
    ) -> None:

        self._id_maquina = _validar_texto(
            id_maquina, "id_maquina"
        )

        self._id_laboratorio = _validar_texto(
            id_laboratorio, "id_laboratorio"
        )

        if not isinstance(en_servicio, bool):
            raise ReservaInvalida(
                "El estado de servicio debe ser booleano."
            )

        self._en_servicio = en_servicio

    @property
    def id_maquina(self) -> str:
        return self._id_maquina

    @property
    def id_laboratorio(self) -> str:
        return self._id_laboratorio

    @property
    def en_servicio(self) -> bool:
        return self._en_servicio

    def verificar_disponibilidad(self) -> None:
        """Impide utilizar una máquina fuera de servicio."""

        if not self._en_servicio:
            raise MaquinaFueraDeServicio(
                "La máquina está fuera de servicio."
            )

    def sacar_de_servicio(self) -> None:
        """Marca la máquina como fuera de servicio."""

        self._en_servicio = False

    def poner_en_servicio(self) -> None:
        """Marca la máquina como disponible para uso."""

        self._en_servicio = True


class Reserva:
    """Representa una reserva de máquina realizada por un estudiante."""

    DURACION_MAXIMA_HORAS = Decimal("2")

    def __init__(
        self,
        id_reserva: str,
        carne_estudiante: str,
        id_maquina: str,
        inicio: datetime,
        fin: datetime,
        estado_reserva_id: int,
    ) -> None:

        self._id_reserva = _validar_texto(
            id_reserva, "id_reserva"
        )

        self._carne_estudiante = _validar_texto(
            carne_estudiante, "carne_estudiante"
        )

        self._id_maquina = _validar_texto(
            id_maquina, "id_maquina"
        )

        _validar_fecha_con_zona(inicio, "inicio")
        _validar_fecha_con_zona(fin, "fin")

        if fin <= inicio:
            raise ReservaInvalida(
                "El fin de la reserva debe ser posterior al inicio."
            )

        segundos = Decimal(
            str((fin - inicio).total_seconds())
        )

        duracion = segundos / Decimal("3600")

        if duracion > self.DURACION_MAXIMA_HORAS:
            raise DuracionReservaExcedida(
                "Una reserva no puede superar las dos horas."
            )

        self._estado_reserva_id = _validar_estado(
            estado_reserva_id
        )

        self._inicio = inicio
        self._fin = fin

    @property
    def id_reserva(self) -> str:
        return self._id_reserva

    @property
    def carne_estudiante(self) -> str:
        return self._carne_estudiante

    @property
    def id_maquina(self) -> str:
        return self._id_maquina

    @property
    def inicio(self) -> datetime:
        return self._inicio

    @property
    def fin(self) -> datetime:
        return self._fin

    @property
    def estado_reserva_id(self) -> int:
        return self._estado_reserva_id

    @property
    def duracion_horas(self) -> Decimal:
        """Devuelve la duración de la reserva en horas."""

        segundos = Decimal(
            str((self._fin - self._inicio).total_seconds())
        )

        return segundos / Decimal("3600")

    def esta_activa(self, estados_activos: set[int]) -> bool:
        """
        Determina si la reserva está activa según los estados
        que la aplicación considera activos.
        """

        return self._estado_reserva_id in estados_activos

    def se_traslapa_con(self, otra: Reserva) -> bool:
        """Comprueba si dos reservas comparten algún intervalo."""

        return (
            self._inicio < otra.fin
            and otra.inicio < self._fin
        )

    def se_traslapa_con_intervalo(
        self,
        inicio: datetime,
        fin: datetime,
        ) -> bool:
        """Comprueba si la reserva se traslapa con un intervalo."""

        return self._inicio < fin and inicio < self._fin

    def cambiar_estado(self, nuevo_estado_id: int) -> None:
        """Actualiza el estado de la reserva."""

        self._estado_reserva_id = _validar_estado(
            nuevo_estado_id
        )

    def cancelar(self, estado_cancelada_id: int) -> None:
        """Cambia la reserva al estado de cancelada."""

        self.cambiar_estado(estado_cancelada_id)

    def finalizar(self, estado_finalizada_id: int) -> None:
        """Cambia la reserva al estado de finalizada."""

        self.cambiar_estado(estado_finalizada_id)

    def liberar_por_ausencia(
        self,
        estado_liberada_id: int,
    ) -> None:
        """Cambia la reserva al estado de liberada por ausencia."""

        self.cambiar_estado(estado_liberada_id)
