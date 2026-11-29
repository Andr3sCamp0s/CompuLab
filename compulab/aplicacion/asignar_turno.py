
"""Caso de uso CU-1: Asignar turnos de trabajo."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from decimal import Decimal
from uuid import uuid4

from compulab.dominio.asistentes import Asistente
from compulab.dominio.errores import (
    AsistenteInactivo,
    BloqueFueraDeDisponibilidad,
    CoordinadorNoAutorizado,
    TopeSemanalExcedido,
    TraslapeDeTurno,
    TurnoInvalido,
)
from compulab.dominio.horarios import Turno, inicio_semana_domingo
from compulab.dominio.puertos import (
    AutorizadorLaboratorios,
    RepositorioAsistentes,
    RepositorioTurnos,
)


class AsignarTurno:
    """Coordina la asignación de turnos y sus reglas de negocio."""

    def __init__(
        self,
        asistentes: RepositorioAsistentes,
        turnos: RepositorioTurnos,
        autorizador: AutorizadorLaboratorios,
    ) -> None:
        self._asistentes = asistentes
        self._turnos = turnos
        self._autorizador = autorizador

    def ejecutar(
        self,
        id_coordinador: str,
        id_laboratorio: str,
        id_asistente: str,
        inicio: datetime,
        fin: datetime,
        acepta_fuera_disponibilidad: bool = False,
    ) -> Turno:
        """Ejecuta el proceso de asignación de un turno."""

        self._validar_datos(
            id_coordinador,
            id_laboratorio,
            id_asistente,
            inicio,
            fin,
            acepta_fuera_disponibilidad,
        )

        self._validar_autorizacion(id_coordinador, id_laboratorio)

        asistente = self._obtener_asistente_activo(id_asistente)

        # Validar disponibilidad y registrar si hubo aceptación excepcional
        aceptado_fuera_disponibilidad = self._validar_disponibilidad(
            asistente,
            inicio,
            fin,
            acepta_fuera_disponibilidad,
        )

        turnos_semana = self._obtener_turnos_semana(
            asistente.id_asistente,
            inicio.date(),
        )

        self._validar_traslapes(
            asistente.id_asistente,
            inicio,
            fin,
            turnos_semana,
        )

        self._validar_tope_semanal(
            asistente,
            inicio,
            fin,
            turnos_semana,
        )

        turno = self._crear_turno(
            id_laboratorio,
            asistente.id_asistente,
            inicio,
            fin,
            aceptado_fuera_disponibilidad,
        )

        self._turnos.guardar(turno)
        return turno

    def _validar_datos(
        self,
        id_coordinador: str,
        id_laboratorio: str,
        id_asistente: str,
        inicio: datetime,
        fin: datetime,
        acepta_fuera_disponibilidad: bool,
    ) -> None:
        """Valida los datos recibidos para crear el turno."""

        for nombre, identificador in (
            ("coordinador", id_coordinador),
            ("laboratorio", id_laboratorio),
            ("asistente", id_asistente),
        ):
            if not isinstance(identificador, str) or not identificador.strip():
                raise TurnoInvalido(
                    f"El identificador del {nombre} es obligatorio."
                )

        if not isinstance(acepta_fuera_disponibilidad, bool):
            raise TurnoInvalido(
                "La aceptación de disponibilidad debe ser booleana."
            )

        self._validar_fecha(inicio, "inicio")
        self._validar_fecha(fin, "fin")

        if fin <= inicio:
            raise TurnoInvalido(
                "La hora de finalización debe ser posterior a la inicial."
            )

        if inicio.date() != fin.date():
            raise TurnoInvalido(
                "Un turno no puede extenderse a otro día."
            )

    @staticmethod
    def _validar_fecha(fecha: datetime, campo: str) -> None:
        """Comprueba que la fecha incluya una zona horaria."""

        if (
            not isinstance(fecha, datetime)
            or fecha.tzinfo is None
            or fecha.utcoffset() is None
        ):
            raise TurnoInvalido(
                f"La fecha de {campo} debe incluir una zona horaria."
            )

    def _validar_autorizacion(
        self,
        id_coordinador: str,
        id_laboratorio: str,
    ) -> None:
        """Verifica que el coordinador pueda administrar el laboratorio."""

        autorizado = self._autorizador.puede_administrar_laboratorio(
            id_coordinador.strip(),
            id_laboratorio.strip(),
        )

        if not autorizado:
            raise CoordinadorNoAutorizado(
                "El coordinador no está autorizado para administrar "
                "este laboratorio."
            )

    def _obtener_asistente_activo(
        self,
        id_asistente: str,
    ) -> Asistente:
        """Obtiene al asistente y verifica que esté activo."""

        asistente = self._asistentes.por_id(id_asistente.strip())

        if asistente is None:
            raise TurnoInvalido("El asistente indicado no existe.")

        if not asistente.activo:
            raise AsistenteInactivo(
                "No se pueden asignar turnos a un asistente inactivo."
            )

        return asistente

    def _validar_disponibilidad(
        self,
        asistente: Asistente,
        inicio: datetime,
        fin: datetime,
        acepta_fuera_disponibilidad: bool,
    ) -> bool:

        esta_disponible = asistente.esta_disponible(inicio, fin)

        if esta_disponible:
            return False

        if not acepta_fuera_disponibilidad:
            raise BloqueFueraDeDisponibilidad(
                "El asistente no está disponible en ese horario."
            )

        return True

    def _obtener_turnos_semana(self,id_asistente: str,fecha: date,) -> list[Turno]:
        """Obtiene los turnos del asistente desde el domingo hasta el sábado."""

        domingo = inicio_semana_domingo(fecha)

        return self._turnos.de_asistente_en_semana(
            id_asistente,
            domingo,
        )

    @staticmethod
    def _validar_traslapes(
        id_asistente: str,
        inicio: datetime,
        fin: datetime,
        turnos_semana: list[Turno],
    ) -> None:
        """Evita que el asistente tenga dos turnos simultáneos."""

        turno_nuevo = Turno(
            id_turno="VALIDACION",
            id_laboratorio="VALIDACION",
            inicio=inicio,
            fin=fin,
            id_asistente=id_asistente,
        )

        for turno_existente in turnos_semana:
            if (
                turno_existente.activo
                and turno_existente.id_asistente == id_asistente
                and turno_nuevo.se_traslapa_con(turno_existente)
            ):
                raise TraslapeDeTurno(
                    "El asistente ya tiene otro turno asignado "
                    "en ese horario."
                )

    @staticmethod
    def _validar_tope_semanal(
        asistente: Asistente,
        inicio: datetime,
        fin: datetime,
        turnos_semana: list[Turno],
    ) -> None:
        """Comprueba que no se supere el máximo semanal de horas."""

        horas_asignadas = Decimal("0")

        for turno in turnos_semana:
            if (
                turno.activo
                and turno.id_asistente == asistente.id_asistente
            ):
                horas_asignadas += turno.duracion_horas

        horas_nuevo_turno = (
            Decimal(str((fin - inicio).total_seconds()))
            / Decimal("3600")
        )

        total_horas = horas_asignadas + horas_nuevo_turno

        if total_horas > asistente.tope_semanal_horas:
            raise TopeSemanalExcedido(
                f"La asignación resultaría en {total_horas} horas semanales, "
                f"superando el límite de "
                f"{asistente.tope_semanal_horas} horas."
            )

    @staticmethod
    def _crear_turno(
        id_laboratorio: str,
        id_asistente: str,
        inicio: datetime,
        fin: datetime,
        aceptado_fuera_disponibilidad: bool,
    ) -> Turno:
        """Construye el turno después de superar las validaciones."""

        return Turno(
            id_turno=f"TURNO-{uuid4().hex}",
            id_laboratorio=id_laboratorio.strip(),
                inicio=inicio,
            fin=fin,
            id_asistente=id_asistente,
            aceptado_fuera_disponibilidad=aceptado_fuera_disponibilidad,
        )
