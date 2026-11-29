from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

import pytest

from compulab.dominio.asistentes import Asistente, BloqueHorario
from compulab.dominio.horarios import Turno, inicio_semana_domingo
from compulab.dominio.errores import (
    AsistenteInactivo,
    BloqueFueraDeDisponibilidad,
    CoordinadorNoAutorizado,
    TopeSemanalExcedido,
    TraslapeDeTurno,
)
from compulab.aplicacion.asignar_turno import AsignarTurno
from compulab.infraestructura.dobles import (
    RepositorioAsistentesDoble,
    RepositorioTurnosDoble,
    AutorizadorLaboratoriosDoble,
)


ZONA = timezone.utc
FECHA_DOMINGO = date(2026, 11, 29)


def crear_fecha(hora: int, minuto: int = 0) -> datetime:
    return datetime(
        FECHA_DOMINGO.year,
        FECHA_DOMINGO.month,
        FECHA_DOMINGO.day,
        hora,
        minuto,
        tzinfo=ZONA,
    )


def crear_asistente(
    id_asistente: str = "A001",
    activo: bool = True,
    tope: Decimal = Decimal("10"),
    disponibilidades=None,
) -> Asistente:
    if disponibilidades is None:
        disponibilidades = [
            BloqueHorario(
                dia=0,
                hora_inicio=time(8, 0),
                hora_fin=time(18, 0),
            )
        ]

    return Asistente(
        id_asistente=id_asistente,
        activo=activo,
        tope_semanal_horas=tope,
        bloques_horario=disponibilidades,
    )


def crear_turno_existente(
    id_turno: str = "T001",
    id_asistente: str = "A001",
    inicio: datetime | None = None,
    fin: datetime | None = None,
) -> Turno:
    return Turno(
        id_turno=id_turno,
        id_laboratorio="LAB01",
        inicio=inicio or crear_fecha(8),
        fin=fin or crear_fecha(10),
        id_asistente=id_asistente,
    )


def crear_escenario(
    asistente: Asistente | None = None,
    turnos_existentes: list[Turno] | None = None,
    autorizado: bool = True,
):
    repositorio_asistentes = RepositorioAsistentesDoble(
        asistentes=[asistente or crear_asistente()]
    )

    repositorio_turnos = RepositorioTurnosDoble(
        turnos=turnos_existentes or []
    )

    autorizador = AutorizadorLaboratoriosDoble(
        autorizado=autorizado
    )

    caso_uso = AsignarTurno(
        asistentes=repositorio_asistentes,
        turnos=repositorio_turnos,
        autorizador=autorizador,
    )

    return {
        "caso_uso": caso_uso,
        "repositorio_asistentes": repositorio_asistentes,
        "repositorio_turnos": repositorio_turnos,
        "autorizador": autorizador,
    }


def ejecutar_asignacion(escenario, acepta_fuera_disponibilidad=False):
    return escenario["caso_uso"].ejecutar(
        id_coordinador="C001",
        id_laboratorio="LAB01",
        id_asistente="A001",
        inicio=crear_fecha(10),
        fin=crear_fecha(12),
        acepta_fuera_disponibilidad=acepta_fuera_disponibilidad,
    )


def test_asignacion_devuelve_un_turno():
    escenario = crear_escenario()

    turno = ejecutar_asignacion(escenario)

    assert isinstance(turno, Turno)


def test_turno_queda_asignado_al_asistente_correcto():
    escenario = crear_escenario()

    turno = ejecutar_asignacion(escenario)

    assert turno.id_asistente == "A001"


def test_turno_conserva_laboratorio_y_horario():
    escenario = crear_escenario()

    turno = ejecutar_asignacion(escenario)

    assert turno.id_laboratorio == "LAB01"
    assert turno.inicio == crear_fecha(10)
    assert turno.fin == crear_fecha(12)


def test_turno_se_guarda_en_el_repositorio():
    escenario = crear_escenario()

    turno = ejecutar_asignacion(escenario)

    turnos_guardados = escenario["repositorio_turnos"].turnos_guardados

    assert turno in turnos_guardados


def test_no_se_asigna_turno_a_asistente_inactivo():
    asistente = crear_asistente(activo=False)
    escenario = crear_escenario(asistente=asistente)

    with pytest.raises(AsistenteInactivo):
        ejecutar_asignacion(escenario)


def test_no_se_asigna_turno_si_coordinador_no_esta_autorizado():
    escenario = crear_escenario(autorizado=False)

    with pytest.raises(CoordinadorNoAutorizado):
        ejecutar_asignacion(escenario)


def test_no_se_asigna_fuera_de_disponibilidad_sin_aceptacion():
    asistente = crear_asistente(disponibilidades=[])
    escenario = crear_escenario(asistente=asistente)

    with pytest.raises(BloqueFueraDeDisponibilidad):
        ejecutar_asignacion(escenario)


def test_se_permite_asignar_fuera_de_disponibilidad_con_aceptacion():
    asistente = crear_asistente(disponibilidades=[])
    escenario = crear_escenario(asistente=asistente)

    turno = ejecutar_asignacion(
        escenario,
        acepta_fuera_disponibilidad=True,
    )

    assert turno.id_asistente == "A001"


def test_no_se_permiten_turnos_traslapados():
    turno_existente = crear_turno_existente(
        inicio=crear_fecha(9),
        fin=crear_fecha(11),
    )

    escenario = crear_escenario(
        turnos_existentes=[turno_existente]
    )

    with pytest.raises(TraslapeDeTurno):
        ejecutar_asignacion(escenario)


def test_no_se_supera_el_tope_semanal():
    asistente = crear_asistente(
        tope=Decimal("4")
    )

    turno_existente = crear_turno_existente(
        inicio=crear_fecha(7),
        fin=crear_fecha(10),
    )

    escenario = crear_escenario(
        asistente=asistente,
        turnos_existentes=[turno_existente],
    )

    # 3 horas existentes + 2 horas nuevas = 5 horas.
    with pytest.raises(TopeSemanalExcedido):
        ejecutar_asignacion(escenario)


def test_inicio_semana_domingo():
    fecha = date(2026, 12, 2)  # Miércoles

    resultado = inicio_semana_domingo(fecha)

    assert resultado == date(2026, 11, 29)


def test_fechas_de_la_misma_semana_comparten_inicio():
    domingo = date(2026, 11, 29)
    miercoles = date(2026, 12, 2)
    sabado = date(2026, 12, 5)

    assert inicio_semana_domingo(domingo) == domingo
    assert inicio_semana_domingo(miercoles) == domingo
    assert inicio_semana_domingo(sabado) == domingo


def test_consulta_turnos_utiliza_semana_de_domingo_a_sabado():
    escenario = crear_escenario()

    ejecutar_asignacion(escenario)

    assert (
        escenario["repositorio_turnos"].ultima_semana_consultada
        == date(2026, 11, 29)
    )


def test_turno_registra_aceptacion_fuera_de_disponibilidad():
    asistente = crear_asistente(disponibilidades=[])
    escenario = crear_escenario(asistente=asistente)

    turno = ejecutar_asignacion(
        escenario,
        acepta_fuera_disponibilidad=True,
    )

    assert turno.aceptado_fuera_disponibilidad is True


def test_turno_no_registra_aceptacion_si_esta_disponible():
    escenario = crear_escenario()

    turno = ejecutar_asignacion(escenario)

    assert turno.aceptado_fuera_disponibilidad is False