
"""Caso de uso para reservar una máquina de CompuLab."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Protocol

from compulab.dominio.errores import (
    LaboratorioCerrado,
    LimiteHorasSemanalesExcedido,
    LimiteReservasActivasExcedido,
    MaquinaYaReservada,
    ReservaInvalida,
)
from compulab.dominio.horarios import inicio_semana_domingo
from compulab.dominio.maquinas import Maquina, Reserva


class RepositorioMaquinas(Protocol):
    """Contrato para consultar máquinas."""

    def por_id(self, id_maquina: str) -> Maquina | None:
        """Obtiene una máquina por su identificador."""
        ...


class RepositorioReservas(Protocol):
    """Contrato para consultar y guardar reservas."""

    def activas_de_estudiante(
        self,
        carne_estudiante: str,
    ) -> list[Reserva]:
        """Obtiene las reservas activas de un estudiante."""
        ...

    def de_maquina_en_intervalo(
        self,
        id_maquina: str,
        inicio: datetime,
        fin: datetime,
    ) -> list[Reserva]:
        """Obtiene las reservas de una máquina en un intervalo."""
        ...

    def de_estudiante_en_semana(
        self,
        carne_estudiante: str,
        inicio_semana: date,
    ) -> list[Reserva]:
        """Obtiene las reservas de un estudiante durante una semana."""
        ...

    def guardar(self, reserva: Reserva) -> Reserva:
        """Guarda una reserva y devuelve la reserva registrada."""
        ...


class RepositorioTurnos(Protocol):
    """Contrato para consultar la cobertura de turnos de un laboratorio."""

    def existe_turno_que_cubre(
        self,
        id_laboratorio: str,
        inicio: datetime,
        fin: datetime,
    ) -> bool:
        """
        Indica si existe un turno que cubre todo el intervalo solicitado.
        """
        ...


class GeneradorIdReserva(Protocol):
    """Contrato para obtener el identificador de una reserva."""

    def generar(self) -> str:
        """Genera un identificador para la reserva."""
        ...


class ReservarMaquina:
    """Coordina las validaciones y la creación de una reserva."""

    LIMITE_HORAS_SEMANALES = Decimal("6")

    def __init__(
        self,
        repositorio_maquinas: RepositorioMaquinas,
        repositorio_reservas: RepositorioReservas,
        repositorio_turnos: RepositorioTurnos,
        generador_id: GeneradorIdReserva,
        estado_reserva_programada_id: int,
        estados_reserva_activos: set[int],
    ) -> None:

        if (
            isinstance(estado_reserva_programada_id, bool)
            or not isinstance(estado_reserva_programada_id, int)
            or estado_reserva_programada_id <= 0
        ):
            raise ValueError(
                "El identificador del estado programado debe ser positivo."
            )

        if (
            not estados_reserva_activos
            or any(
                isinstance(estado, bool)
                or not isinstance(estado, int)
                or estado <= 0
                for estado in estados_reserva_activos
            )
        ):
            raise ValueError(
                "Debe proporcionarse un conjunto válido de estados activos."
            )

        if estado_reserva_programada_id not in estados_reserva_activos:
            raise ValueError(
                "El estado programado debe pertenecer a los estados activos."
            )

        self._repositorio_maquinas = repositorio_maquinas
        self._repositorio_reservas = repositorio_reservas
        self._repositorio_turnos = repositorio_turnos
        self._generador_id = generador_id

        self._estado_reserva_programada_id = (
            estado_reserva_programada_id
        )

        self._estados_reserva_activos = set(
            estados_reserva_activos
        )

    def ejecutar(
        self,
        carne_estudiante: str,
        id_maquina: str,
        inicio: datetime,
        fin: datetime,
    ) -> Reserva:
        """Ejecuta el proceso completo de reserva de una máquina."""

        self._validar_datos(
            carne_estudiante,
            id_maquina,
            inicio,
            fin,
        )

        maquina = self._obtener_maquina(id_maquina)

        maquina.verificar_disponibilidad()

        self._validar_laboratorio_abierto(
            maquina,
            inicio,
            fin,
        )

        self._validar_maquina_disponible(
            id_maquina,
            inicio,
            fin,
        )

        self._validar_reservas_activas_estudiante(
            carne_estudiante,
        )

        reserva = self._crear_reserva(
            carne_estudiante,
            id_maquina,
            inicio,
            fin,
        )

        self._validar_limite_semanal(
            carne_estudiante,
            inicio,
            reserva,
        )

        return self._repositorio_reservas.guardar(reserva)

    def _validar_datos(
        self,
        carne_estudiante: str,
        id_maquina: str,
        inicio: datetime,
        fin: datetime,
    ) -> None:
        """Valida los datos recibidos antes de consultar repositorios."""

        if not isinstance(carne_estudiante, str) or not carne_estudiante.strip():
            raise ReservaInvalida(
                "El carné del estudiante es obligatorio."
            )

        if not isinstance(id_maquina, str) or not id_maquina.strip():
            raise ReservaInvalida(
                "El identificador de la máquina es obligatorio."
            )

        for fecha, campo in (
            (inicio, "inicio"),
            (fin, "fin"),
        ):
            if (
                not isinstance(fecha, datetime)
                or fecha.tzinfo is None
                or fecha.utcoffset() is None
            ):
                raise ReservaInvalida(
                    f"{campo} debe incluir una zona horaria explícita."
                )

        if fin <= inicio:
            raise ReservaInvalida(
                "El fin de la reserva debe ser posterior al inicio."
            )

    def _obtener_maquina(self, id_maquina: str) -> Maquina:
        """Obtiene la máquina o informa que no existe."""

        maquina = self._repositorio_maquinas.por_id(id_maquina)

        if maquina is None:
            raise ReservaInvalida(
                "La máquina indicada no existe."
            )

        return maquina

    def _validar_laboratorio_abierto(
        self,
        maquina: Maquina,
        inicio: datetime,
        fin: datetime,
    ) -> None:
        """Comprueba que un turno cubra todo el intervalo de reserva."""

        existe_cobertura = (
            self._repositorio_turnos.existe_turno_que_cubre(
                maquina.id_laboratorio,
                inicio,
                fin,
            )
        )

        if not existe_cobertura:
            raise LaboratorioCerrado(
                "El laboratorio no estará abierto durante todo el periodo solicitado."
            )

    def _validar_maquina_disponible(
        self,
        id_maquina: str,
        inicio: datetime,
        fin: datetime,
    ) -> None:
        """Comprueba que no existan reservas activas traslapadas."""

        reservas = self._repositorio_reservas.de_maquina_en_intervalo(
            id_maquina,
            inicio,
            fin,
        )

        for reserva_existente in reservas:
            if (
                reserva_existente.esta_activa(
                    self._estados_reserva_activos
                )
                and reserva_existente.se_traslapa_con_intervalo(
                    inicio,
                    fin,
                )
            ):
                raise MaquinaYaReservada(
                    "La máquina ya tiene una reserva activa en ese horario."
                )

    def _validar_reservas_activas_estudiante(
        self,
        carne_estudiante: str,
    ) -> None:
        """Impide que un estudiante tenga más de una reserva activa."""

        reservas = (
            self._repositorio_reservas.activas_de_estudiante(
                carne_estudiante
            )
        )

        for reserva in reservas:
            if reserva.esta_activa(self._estados_reserva_activos):
                raise LimiteReservasActivasExcedido(
                    "El estudiante ya tiene una reserva activa."
                )

    def _validar_limite_semanal(
        self,
        carne_estudiante: str,
        inicio: datetime,
        nueva_reserva: Reserva,
    ) -> None:
        """Comprueba que el estudiante no supere seis horas semanales."""

        inicio_semana = inicio_semana_domingo(inicio.date())

        reservas = (
            self._repositorio_reservas.de_estudiante_en_semana(
                carne_estudiante,
                inicio_semana,
            )
        )

        horas_reservadas = Decimal("0")

        for reserva in reservas:
            if reserva.esta_activa(self._estados_reserva_activos):
                horas_reservadas += reserva.duracion_horas

        total_horas = (
            horas_reservadas + nueva_reserva.duracion_horas
        )

        if total_horas > self.LIMITE_HORAS_SEMANALES:
            raise LimiteHorasSemanalesExcedido(
                "La reserva haría que el estudiante supere "
                "las seis horas semanales permitidas."
            )

    def _crear_reserva(
        self,
        carne_estudiante: str,
        id_maquina: str,
        inicio: datetime,
        fin: datetime,
    ) -> Reserva:
        """Construye la entidad de dominio de la nueva reserva."""

        id_reserva = self._generador_id.generar()

        return Reserva(
            id_reserva=id_reserva,
            carne_estudiante=carne_estudiante,
            id_maquina=id_maquina,
            inicio=inicio,
            fin=fin,
            estado_reserva_id=self._estado_reserva_programada_id,
        )
