"""Dobles en memoria para ejecutar pruebas rápidas sin base de datos ni red."""

from __future__ import annotations

from datetime import datetime, date
from compulab.dominio.asistentes import Asistente
from compulab.dominio.horarios import Turno
from typing import Any

from compulab.dominio.errores import MarcaInvalida
from compulab.dominio.liquidacion import (
    AsistenteLiquidacion,
    CategoriaAsistente,
    CierreMensual,
    MarcaAsistencia,
    TarifaVigente,
)


class RelojFijo:
    """Reloj determinista para pruebas."""

    def __init__(self, instante: datetime) -> None:
        self._instante = instante

    def ahora(self) -> datetime:
        return self._instante

    def fijar(self, instante: datetime) -> None:
        self._instante = instante


class NotificadorEspia:
    """Guarda en memoria todas las notificaciones emitidas durante una prueba."""

    def __init__(self) -> None:
        self.enviadas: list[tuple[str, str, str]] = []

    def notificar(self, destinatario: str, asunto: str, mensaje: str) -> None:
        self.enviadas.append((destinatario, asunto, mensaje))


class CatalogoTarifasEnMemoria:
    """Combina la tarifa de categoría y el porcentaje global vigentes en el mes."""

    def __init__(self, tarifas: list[TarifaVigente] | None = None) -> None:
        self._tarifas: list[TarifaVigente] = []
        for tarifa in tarifas or []:
            self.agregar(tarifa)

    def agregar(self, tarifa: TarifaVigente) -> None:
        for existente in self._tarifas:
            if existente.vigente_desde != tarifa.vigente_desde:
                continue
            if existente.categoria == tarifa.categoria:
                raise MarcaInvalida("Ya existe una tarifa de la categoría para ese mes.")
            if existente.porcentaje_recargo != tarifa.porcentaje_recargo:
                raise MarcaInvalida("El porcentaje de recargo es global, no depende de la categoría.")
        self._tarifas.append(tarifa)

    def vigente_en(
        self, categoria: CategoriaAsistente, momento: datetime
    ) -> TarifaVigente | None:
        candidatas = [
            t
            for t in self._tarifas
            if t.categoria == categoria and t.vigente_desde <= momento
        ]
        if not candidatas:
            return None
        base = max(candidatas, key=lambda t: t.vigente_desde)
        recargo = max(
            (t for t in self._tarifas if t.vigente_desde <= momento),
            key=lambda t: t.vigente_desde,
        )
        return TarifaVigente(categoria, base.tarifa_hora, recargo.porcentaje_recargo,
                             max(base.vigente_desde, recargo.vigente_desde))


class RepositorioMarcasEnMemoria:
    """Almacena marcas de asistencia completas que se traslapan con un rango."""

    def __init__(self, marcas: list[MarcaAsistencia] | None = None) -> None:
        self._marcas: list[MarcaAsistencia] = list(marcas or [])

    def agregar(self, marca: MarcaAsistencia) -> None:
        self._marcas.append(marca)

    def en_rango(self, inicio: datetime, fin: datetime) -> list[MarcaAsistencia]:
        return [m for m in self._marcas if m.entrada < fin and m.salida > inicio]


class RepositorioAsistentesLiquidacionEnMemoria:
    """Almacena datos de asistentes para liquidación en memoria."""

    def __init__(self, asistentes: list[AsistenteLiquidacion] | None = None) -> None:
        self._asistentes: list[AsistenteLiquidacion] = list(asistentes or [])

    def agregar(self, asistente: AsistenteLiquidacion) -> None:
        self._asistentes.append(asistente)

    def listar_para_liquidacion(self) -> list[AsistenteLiquidacion]:
        return list(self._asistentes)


class RepositorioCierresEnMemoria:
    """Almacena cierres mensuales por clave (anno, mes)."""

    def __init__(self) -> None:
        self._cierres: dict[tuple[int, int], CierreMensual] = {}

    def por_periodo(self, anno: int, mes: int) -> CierreMensual | None:
        return self._cierres.get((anno, mes))

    def guardar(self, cierre: CierreMensual) -> None:
        self._cierres[cierre.clave_periodo] = cierre

    def total_guardados(self) -> int:
        return len(self._cierres)


class RepositorioAsistentesDoble:
    """Repositorio en memoria para pruebas de asistentes."""

    def __init__(self, asistentes: list[Asistente] | None = None):
        self._asistentes = {
            asistente.id_asistente: asistente
            for asistente in (asistentes or [])
        }

    def por_id(self, id_asistente: str) -> Asistente | None:
        return self._asistentes.get(id_asistente)

    def agregar(self, asistente: Asistente) -> None:
        self._asistentes[asistente.id_asistente] = asistente


class RepositorioTurnosDoble:
    """Repositorio en memoria para pruebas de turnos."""

    def __init__(self, turnos: list[Turno] | None = None):
        self._turnos = list(turnos or [])
        self.turnos_guardados: list[Turno] = []
        self.ultima_semana_consultada: date | None = None

    def de_asistente_en_semana(
        self,
        id_asistente: str,
        inicio_semana: date,
    ) -> list[Turno]:

        self.ultima_semana_consultada = inicio_semana
        fin_semana = date.fromordinal(
            inicio_semana.toordinal() + 6
        )

        return [
            turno
            for turno in self._turnos
            if turno.id_asistente == id_asistente
            and inicio_semana <= turno.inicio.date() <= fin_semana
        ]

    def de_laboratorio_en_rango(
        self,
        id_laboratorio: str,
        inicio: datetime,
        fin: datetime,
    ) -> list[Turno]:

        return [
            turno
            for turno in self._turnos
            if turno.id_laboratorio == id_laboratorio
            and turno.inicio < fin
            and inicio < turno.fin
        ]

    def existe_turno_que_cubre(
        self,
        id_laboratorio: str,
        inicio: datetime,
        fin: datetime,
    ) -> bool:
        return any(
            turno.id_laboratorio == id_laboratorio
            and turno.inicio <= inicio
            and turno.fin >= fin
            for turno in self._turnos
        )

    def guardar(self, turno: Turno) -> None:
        self._turnos.append(turno)
        self.turnos_guardados.append(turno)

    def agregar(self, turno: Turno) -> None:
        self._turnos.append(turno)


class AutorizadorLaboratoriosDoble:
    """Simula la autorización de coordinadores sobre laboratorios."""

    def __init__(self, autorizado: bool = True):
        self._autorizado = autorizado

    def puede_administrar_laboratorio(
        self,
        id_coordinador: str,
        id_laboratorio: str,
    ) -> bool:
        return self._autorizado

    def cambiar_autorizacion(self, autorizado: bool) -> None:
        self._autorizado = autorizado

class RepositorioMaquinasDoble:
    """Repositorio en memoria para pruebas de máquinas."""

    def __init__(self, maquinas: list[Any] | None = None):
        self._maquinas = {
            maquina.id_maquina: maquina
            for maquina in (maquinas or [])
        }

    def por_id(self, id_maquina: str) -> Any | None:
        return self._maquinas.get(id_maquina)

    def agregar(self, maquina: Any) -> None:
        self._maquinas[maquina.id_maquina] = maquina


class RepositorioReservasDoble:
    """Repositorio en memoria para pruebas de reservas."""

    def __init__(
        self,
        reservas: list[Any] | None = None,
        estados_activos: set[int] | None = None,
    ):
        self._reservas = list(reservas or [])
        self._estados_activos = estados_activos or set()
        self.reservas_guardadas: list[Any] = []
        self.ultima_semana_consultada: date | None = None

    def activas_de_estudiante(
        self,
        carne_estudiante: str,
    ) -> list[Any]:
        return [
            reserva
            for reserva in self._reservas
            if reserva.carne_estudiante == carne_estudiante
            and reserva.esta_activa(self._estados_activos)
        ]

    def de_maquina_en_intervalo(
        self,
        id_maquina: str,
        inicio: datetime,
        fin: datetime,
    ) -> list[Any]:
        return [
            reserva
            for reserva in self._reservas
            if reserva.id_maquina == id_maquina
            and reserva.se_traslapa_con_intervalo(inicio, fin)
        ]

    def de_estudiante_en_semana(
        self,
        carne_estudiante: str,
        inicio_semana: date,
    ) -> list[Any]:
        self.ultima_semana_consultada = inicio_semana
        fin_semana = date.fromordinal(
            inicio_semana.toordinal() + 6
        )

        return [
            reserva
            for reserva in self._reservas
            if reserva.carne_estudiante == carne_estudiante
            and inicio_semana <= reserva.inicio.date() <= fin_semana
        ]

    def guardar(self, reserva: Any) -> Any:
        self._reservas.append(reserva)
        self.reservas_guardadas.append(reserva)
        return reserva

    def agregar(self, reserva: Any) -> None:
        self._reservas.append(reserva)


class GeneradorIdReservaDoble:
    """Generador secuencial de identificadores para pruebas."""

    def __init__(self):
        self._contador = 0

    def generar(self) -> str:
        self._contador += 1
        return f"RES-{self._contador:04d}"