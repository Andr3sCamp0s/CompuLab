"""Pruebas unitarias de CU-2: Reservar máquina.
Ejecutar desde la raíz: pytest -v tests/test_reservar_maquina.py
"""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import pytest

from compulab.aplicacion.reservar_maquina import ReservarMaquina
from compulab.dominio.errores import (
    DuracionReservaExcedida, LaboratorioCerrado,
    LimiteHorasSemanalesExcedido, LimiteReservasActivasExcedido,
    MaquinaFueraDeServicio, MaquinaYaReservada, ReservaInvalida,
)
from compulab.dominio.maquinas import Maquina, Reserva

UTC = timezone.utc
PROGRAMADA, EN_CURSO, CANCELADA = 1, 2, 3
ESTADOS_ACTIVOS = {PROGRAMADA, EN_CURSO}


def fecha(hora, minuto=0, dia=29):
    return datetime(2026, 11, dia, hora, minuto, tzinfo=UTC)


class RepositorioMaquinasDoble:
    def __init__(self, maquinas=None):
        self.maquinas = {m.id_maquina: m for m in (maquinas or [])}

    def por_id(self, id_maquina):
        return self.maquinas.get(id_maquina)


class RepositorioReservasDoble:
    def __init__(self, reservas=None):
        self.reservas = list(reservas or [])
        self.reservas_guardadas = []

    def activas_de_estudiante(self, carne):
        return [r for r in self.reservas
                if r.carne_estudiante == carne and r.esta_activa(ESTADOS_ACTIVOS)]

    def de_maquina_en_intervalo(self, id_maquina, inicio, fin):
        return [r for r in self.reservas
                if r.id_maquina == id_maquina
                and r.se_traslapa_con_intervalo(inicio, fin)]

    def de_estudiante_en_semana(self, carne, inicio_semana):
        fin_semana = inicio_semana + timedelta(days=7)
        return [r for r in self.reservas
                if r.carne_estudiante == carne
                and inicio_semana <= r.inicio.date() < fin_semana]

    def guardar(self, reserva):
        self.reservas.append(reserva)
        self.reservas_guardadas.append(reserva)
        return reserva


class RepositorioTurnosDoble:
    def __init__(self, cubre_intervalo=True):
        self.cubre_intervalo = cubre_intervalo
        self.ultima_consulta = None

    def existe_turno_que_cubre(self, id_laboratorio, inicio, fin):
        self.ultima_consulta = (id_laboratorio, inicio, fin)
        return self.cubre_intervalo


class GeneradorIdReservaDoble:
    def __init__(self, identificador="RES-0001"):
        self.identificador = identificador
        self.llamadas = 0

    def generar(self):
        self.llamadas += 1
        return self.identificador


def crear_reserva(*, id_reserva="RES-ANTERIOR", carne="EST-001",
                  maquina="MAQ-01", inicio=None, fin=None, estado=PROGRAMADA):
    inicio = inicio or fecha(8)
    fin = fin or inicio + timedelta(hours=1)
    return Reserva(
        id_reserva=id_reserva, carne_estudiante=carne, id_maquina=maquina,
        inicio=inicio, fin=fin, estado_reserva_id=estado,
    )


def crear_escenario(*, maquina=None, reservas=None,
                    laboratorio_abierto=True, identificador="RES-0001"):
    maquina = maquina or Maquina("MAQ-01", "LAB-01")
    repo_maquinas = RepositorioMaquinasDoble([maquina])
    repo_reservas = RepositorioReservasDoble(reservas)
    repo_turnos = RepositorioTurnosDoble(laboratorio_abierto)
    generador = GeneradorIdReservaDoble(identificador)
    caso = ReservarMaquina(
        repo_maquinas, repo_reservas, repo_turnos, generador,
        estado_reserva_programada_id=PROGRAMADA,
        estados_reserva_activos=ESTADOS_ACTIVOS,
    )
    return {
        "caso": caso, "maquina": maquina, "reservas": repo_reservas,
        "turnos": repo_turnos, "generador": generador,
    }


def reservar(escenario, *, carne="EST-001", maquina="MAQ-01",
             inicio=None, fin=None):
    inicio = inicio or fecha(10)
    fin = fin or inicio + timedelta(hours=1)
    return escenario["caso"].ejecutar(carne, maquina, inicio, fin)


def test_maquina_se_crea_disponible_por_defecto():
    maquina = Maquina("MAQ-01", "LAB-01")
    assert maquina.id_maquina == "MAQ-01"
    assert maquina.id_laboratorio == "LAB-01"
    assert maquina.en_servicio is True
    maquina.verificar_disponibilidad()


@pytest.mark.parametrize("ids", [("", "LAB-01"), ("MAQ-01", ""), (" ", "LAB-01")])
def test_maquina_rechaza_identificadores_vacios(ids):
    with pytest.raises(ReservaInvalida):
        Maquina(*ids)


def test_maquina_rechaza_estado_no_booleano():
    with pytest.raises(ReservaInvalida):
        Maquina("MAQ-01", "LAB-01", 1)


def test_maquina_fuera_de_servicio_no_esta_disponible():
    maquina = Maquina("MAQ-01", "LAB-01", False)
    with pytest.raises(MaquinaFueraDeServicio):
        maquina.verificar_disponibilidad()


def test_maquina_puede_salir_y_volver_a_servicio():
    maquina = Maquina("MAQ-01", "LAB-01")
    maquina.sacar_de_servicio()
    assert maquina.en_servicio is False
    with pytest.raises(MaquinaFueraDeServicio):
        maquina.verificar_disponibilidad()
    maquina.poner_en_servicio()
    assert maquina.en_servicio is True
    maquina.verificar_disponibilidad()


def test_reserva_se_crea_con_datos_validos_y_duracion_correcta():
    reserva = crear_reserva(inicio=fecha(10), fin=fecha(12))
    assert reserva.id_reserva == "RES-ANTERIOR"
    assert reserva.carne_estudiante == "EST-001"
    assert reserva.id_maquina == "MAQ-01"
    assert reserva.estado_reserva_id == PROGRAMADA
    assert reserva.duracion_horas == Decimal("2")
    assert reserva.esta_activa(ESTADOS_ACTIVOS)


@pytest.mark.parametrize("datos", [
    {"id_reserva": ""}, {"carne": ""}, {"maquina": ""},
])
def test_reserva_rechaza_identificadores_vacios(datos):
    with pytest.raises(ReservaInvalida):
        crear_reserva(**datos)


@pytest.mark.parametrize("inicio,fin", [
    (datetime(2026, 11, 29, 10), fecha(11)),
    (fecha(10), datetime(2026, 11, 29, 11)),
])
def test_reserva_rechaza_fechas_sin_zona(inicio, fin):
    with pytest.raises(ReservaInvalida):
        crear_reserva(inicio=inicio, fin=fin)


@pytest.mark.parametrize("inicio,fin", [
    (fecha(10), fecha(10)), (fecha(11), fecha(10)),
])
def test_reserva_rechaza_fin_igual_o_anterior(inicio, fin):
    with pytest.raises(ReservaInvalida):
        crear_reserva(inicio=inicio, fin=fin)


def test_reserva_acepta_dos_horas_exactas():
    assert crear_reserva(inicio=fecha(10), fin=fecha(12)).duracion_horas == Decimal("2")


def test_reserva_rechaza_mas_de_dos_horas():
    with pytest.raises(DuracionReservaExcedida):
        crear_reserva(inicio=fecha(10), fin=fecha(12, 1))


@pytest.mark.parametrize("estado", [0, -1, 1.5, True])
def test_reserva_rechaza_estado_invalido(estado):
    with pytest.raises(ReservaInvalida):
        crear_reserva(estado=estado)


def test_reserva_distingue_estados_activos_e_inactivos():
    activa = crear_reserva(estado=PROGRAMADA)
    cancelada = crear_reserva(estado=CANCELADA)
    assert activa.esta_activa(ESTADOS_ACTIVOS) is True
    assert cancelada.esta_activa(ESTADOS_ACTIVOS) is False


def test_reserva_detecta_traslape():
    primera = crear_reserva(inicio=fecha(10), fin=fecha(11))
    segunda = crear_reserva(inicio=fecha(10, 30), fin=fecha(11, 30))
    assert primera.se_traslapa_con(segunda) is True
    assert primera.se_traslapa_con_intervalo(fecha(10, 30), fecha(11, 30)) is True


def test_reservas_contiguas_no_se_traslapan():
    primera = crear_reserva(inicio=fecha(10), fin=fecha(11))
    segunda = crear_reserva(inicio=fecha(11), fin=fecha(12))
    assert primera.se_traslapa_con(segunda) is False


def test_reserva_cambia_estado_y_rechaza_estado_invalido():
    reserva = crear_reserva()
    reserva.cambiar_estado(CANCELADA)
    assert reserva.estado_reserva_id == CANCELADA
    assert reserva.esta_activa(ESTADOS_ACTIVOS) is False
    with pytest.raises(ReservaInvalida):
        reserva.cambiar_estado(0)


def test_reserva_exitosa_se_crea_y_se_guarda():
    e = crear_escenario()
    reserva = reservar(e)
    assert reserva.id_reserva == "RES-0001"
    assert reserva.carne_estudiante == "EST-001"
    assert reserva.id_maquina == "MAQ-01"
    assert reserva.estado_reserva_id == PROGRAMADA
    assert e["reservas"].reservas_guardadas == [reserva]
    assert e["generador"].llamadas == 1


def test_consulta_cobertura_del_laboratorio_y_periodo_correctos():
    e = crear_escenario()
    inicio, fin = fecha(10), fecha(11)
    reservar(e, inicio=inicio, fin=fin)
    assert e["turnos"].ultima_consulta == ("LAB-01", inicio, fin)


@pytest.mark.parametrize("carne,maquina", [("", "MAQ-01"), ("EST-01", "")])
def test_caso_uso_rechaza_identificadores_vacios(carne, maquina):
    e = crear_escenario()
    with pytest.raises(ReservaInvalida):
        reservar(e, carne=carne, maquina=maquina)
    assert e["reservas"].reservas_guardadas == []


@pytest.mark.parametrize("inicio,fin", [
    (datetime(2026, 11, 29, 10), fecha(11)),
    (fecha(10), datetime(2026, 11, 29, 11)),
    (fecha(10), fecha(10)),
    (fecha(11), fecha(10)),
])
def test_caso_uso_rechaza_fechas_invalidas(inicio, fin):
    e = crear_escenario()
    with pytest.raises(ReservaInvalida):
        reservar(e, inicio=inicio, fin=fin)


def test_rechaza_maquina_inexistente():
    e = crear_escenario()
    with pytest.raises(ReservaInvalida):
        reservar(e, maquina="MAQ-NO-EXISTE")
    assert e["reservas"].reservas_guardadas == []


def test_rechaza_maquina_fuera_de_servicio():
    e = crear_escenario(maquina=Maquina("MAQ-01", "LAB-01", False))
    with pytest.raises(MaquinaFueraDeServicio):
        reservar(e)
    assert e["reservas"].reservas_guardadas == []


def test_rechaza_si_no_hay_turno_que_cubra_todo_el_intervalo():
    e = crear_escenario(laboratorio_abierto=False)
    with pytest.raises(LaboratorioCerrado):
        reservar(e)
    assert e["reservas"].reservas_guardadas == []


def test_rechaza_traslape_con_reserva_activa_de_otra_persona():
    existente = crear_reserva(
        carne="EST-OTRO", inicio=fecha(10), fin=fecha(11),
        estado=PROGRAMADA,
    )
    e = crear_escenario(reservas=[existente])
    with pytest.raises(MaquinaYaReservada):
        reservar(e, inicio=fecha(10, 30), fin=fecha(11, 30))
    assert e["reservas"].reservas_guardadas == []


def test_permite_reservar_en_horario_contiguo_a_otra_reserva():
    existente = crear_reserva(carne="EST-OTRO", inicio=fecha(8), fin=fecha(9))
    e = crear_escenario(reservas=[existente])
    nueva = reservar(e, inicio=fecha(9), fin=fecha(10))
    assert nueva in e["reservas"].reservas_guardadas


def test_traslape_con_reserva_cancelada_no_bloquea_maquina():
    existente = crear_reserva(
        carne="EST-OTRO", inicio=fecha(10), fin=fecha(11), estado=CANCELADA,
    )
    e = crear_escenario(reservas=[existente])
    nueva = reservar(e, inicio=fecha(10, 30), fin=fecha(11, 30))
    assert nueva in e["reservas"].reservas_guardadas


def test_estudiante_no_puede_tener_otra_reserva_activa():
    existente = crear_reserva(
        carne="EST-001", maquina="MAQ-OTRA",
        inicio=fecha(8), fin=fecha(9), estado=PROGRAMADA,
    )
    e = crear_escenario(reservas=[existente])
    with pytest.raises(LimiteReservasActivasExcedido):
        reservar(e, inicio=fecha(10), fin=fecha(11))
    assert e["reservas"].reservas_guardadas == []


def test_reserva_cancelada_del_estudiante_no_impide_nueva_reserva():
    existente = crear_reserva(
        carne="EST-001", maquina="MAQ-OTRA",
        inicio=fecha(8), fin=fecha(9), estado=CANCELADA,
    )
    e = crear_escenario(reservas=[existente])
    nueva = reservar(e, inicio=fecha(10), fin=fecha(11))
    assert nueva in e["reservas"].reservas_guardadas


def test_caso_uso_acepta_dos_horas_exactas():
    e = crear_escenario()
    reserva = reservar(e, inicio=fecha(10), fin=fecha(12))
    assert reserva.duracion_horas == Decimal("2")


def test_caso_uso_rechaza_mas_de_dos_horas():
    e = crear_escenario()
    with pytest.raises(DuracionReservaExcedida):
        reservar(e, inicio=fecha(10), fin=fecha(12, 1))
    assert e["reservas"].reservas_guardadas == []


def test_limite_semanal_acepta_exactamente_seis_horas():
    """Prueba aislada: el flujo público bloquea antes otra reserva activa."""
    existentes = [
        crear_reserva(id_reserva="R1", maquina="M1", inicio=fecha(7),
                      fin=fecha(9)),
        crear_reserva(id_reserva="R2", maquina="M2", inicio=fecha(13),
                      fin=fecha(15)),
    ]
    e = crear_escenario(reservas=existentes)
    nueva = crear_reserva(id_reserva="RN", maquina="MAQ-01",
                          inicio=fecha(16), fin=fecha(18))
    e["caso"]._validar_limite_semanal("EST-001", nueva.inicio, nueva)


def test_limite_semanal_rechaza_mas_de_seis_horas():
    existentes = [
        crear_reserva(id_reserva="R1", maquina="M1", inicio=fecha(7),
                      fin=fecha(9)),
        crear_reserva(id_reserva="R2", maquina="M2", inicio=fecha(13),
                      fin=fecha(15)),
        crear_reserva(id_reserva="R3", maquina="M3", inicio=fecha(16),
                      fin=fecha(17)),
    ]
    e = crear_escenario(reservas=existentes)
    nueva = crear_reserva(id_reserva="RN", maquina="MAQ-01",
                          inicio=fecha(18), fin=fecha(20))
    with pytest.raises(LimiteHorasSemanalesExcedido):
        e["caso"]._validar_limite_semanal("EST-001", nueva.inicio, nueva)


def test_limite_semanal_ignora_reservas_inactivas():
    existente = crear_reserva(
        maquina="M1", inicio=fecha(7), fin=fecha(9), estado=CANCELADA,
    )
    e = crear_escenario(reservas=[existente])
    nueva = crear_reserva(id_reserva="RN", maquina="MAQ-01",
                          inicio=fecha(10), fin=fecha(12))
    e["caso"]._validar_limite_semanal("EST-001", nueva.inicio, nueva)


@pytest.mark.parametrize("programada,activas", [
    (0, {1, 2}), (-1, {1, 2}), (True, {1, 2}),
    (1, set()), (1, {True, 2}), (3, {1, 2}),
])
def test_constructor_rechaza_configuracion_de_estados_invalida(programada, activas):
    with pytest.raises(ValueError):
        ReservarMaquina(
            RepositorioMaquinasDoble(), RepositorioReservasDoble(),
            RepositorioTurnosDoble(), GeneradorIdReservaDoble(),
            programada, activas,
        )


def test_flujo_publico_suma_reservas_finalizadas_en_tope_semanal():
    """Reservas finalizadas de la misma semana no bloquean por activa, pero sí consumen cuota."""
    FINALIZADA = 4
    cuota = ESTADOS_ACTIVOS | {FINALIZADA}
    maquina = Maquina("MAQ-01", "LAB-01")
    existentes = [
        crear_reserva(id_reserva="R1", maquina="M1", inicio=fecha(7, dia=29), fin=fecha(9, dia=29), estado=FINALIZADA),
        crear_reserva(id_reserva="R2", maquina="M2", inicio=fecha(7, dia=30), fin=fecha(9, dia=30), estado=FINALIZADA),
        crear_reserva(id_reserva="R3", maquina="M3", inicio=fecha(10, dia=30), fin=fecha(11, dia=30), estado=FINALIZADA),
    ]
    repo_reservas = RepositorioReservasDoble(existentes)
    caso = ReservarMaquina(
        RepositorioMaquinasDoble([maquina]),
        repo_reservas,
        RepositorioTurnosDoble(True),
        GeneradorIdReservaDoble("RES-0099"),
        estado_reserva_programada_id=PROGRAMADA,
        estados_reserva_activos=ESTADOS_ACTIVOS,
        estados_que_consumen_cuota=cuota,
    )

    # 5h finalizadas + 2h nuevas = 7h > 6h -> debe rechazarse desde ejecutar()
    with pytest.raises(LimiteHorasSemanalesExcedido):
        caso.ejecutar("EST-001", "MAQ-01", fecha(14, dia=30), fecha(16, dia=30))

    # 5h finalizadas + 1h nueva = 6h exactas -> debe permitirse
    creada = caso.ejecutar("EST-001", "MAQ-01", fecha(14, dia=30), fecha(15, dia=30))
    assert creada.id_reserva == "RES-0099"
