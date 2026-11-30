"""Puertos (interfaces requeridas) del núcleo de dominio CompuLab.

Todas las dependencias externas (persistencia, reloj, notificaciones, exportación)
se declaran como Protocol para mantener el dominio desacoplado y testeable con dobles.
"""

from __future__ import annotations

from datetime import datetime, date
from typing import Protocol
from compulab.dominio.asistentes import Asistente
from compulab.dominio.horarios import Turno
from compulab.dominio.maquinas import Maquina, Reserva

from compulab.dominio.liquidacion import (
    AsistenteLiquidacion,
    CategoriaAsistente,
    CierreMensual,
    LineaPago,
    MarcaAsistencia,
    TarifaVigente,
)


# --- Puertos transversales ---


class Reloj(Protocol):
    """Fuente oficial de hora institucional (inyectada para evitar datetime.now())."""

    def ahora(self) -> datetime: ...


class Notificador(Protocol):
    """Canal para enviar avisos operativos (coordinadores y estudiantes)."""

    def notificar(self, destinatario: str, asunto: str, mensaje: str) -> None: ...


# --- Puertos de Liquidación / Cierre Mensual (CU-3) ---


class CatalogoTarifas(Protocol):
    """Combina la tarifa de categoría y el porcentaje global vigentes en una fecha dada."""

    def vigente_en(
        self, categoria: CategoriaAsistente, momento: datetime
    ) -> TarifaVigente | None: ...


class RepositorioMarcas(Protocol):
    """Devuelve marcas que intersectan [inicio, fin), con su inicio de turno programado.

    El adaptador real debe rechazar datos incompletos o inconsistentes relevantes
    con CierreInvalido; nunca omitir silenciosamente una marca sin salida.
    """

    def en_rango(self, inicio: datetime, fin: datetime) -> list[MarcaAsistencia]: ...


class RepositorioAsistentesLiquidacion(Protocol):
    """Consulta los datos contractuales de asistentes para el cierre mensual."""

    def listar_para_liquidacion(self) -> list[AsistenteLiquidacion]: ...


class RepositorioCierres(Protocol):
    """Persistencia inmutable e idempotente de cierres mensuales."""

    def por_periodo(self, anno: int, mes: int) -> CierreMensual | None: ...

    def guardar(self, cierre: CierreMensual) -> None: ...


class ExportadorBecas(Protocol):
    """Capa anticorrupción para generar el archivo que acepta la Oficina de Becas."""

    def generar_archivo(
        self, anno: int, mes: int, lineas: tuple[LineaPago, ...]
    ) -> str: ...


# --- Puertos base para Horarios (CU-1) y Reservas de Máquinas (CU-2) ---
# Contratos estructurales listos para que el módulo de horarios y máquinas los consuma.


class RepositorioAsistentes(Protocol):
    """Consulta y persistencia de asistentes."""

    def por_id(self, id_asistente: str) -> Asistente | None: ...

class RepositorioTurnos(Protocol):
    """Consulta y persistencia de turnos de laboratorio."""

    def de_asistente_en_semana(
        self,
        id_asistente: str,
        inicio_semana: date,
    ) -> list[Turno]: ...

    def de_laboratorio_en_rango(
        self,
        id_laboratorio: str,
        inicio: datetime,
        fin: datetime,
    ) -> list[Turno]: ...

    def existe_turno_que_cubre(
        self,
        id_laboratorio: str,
        inicio: datetime,
        fin: datetime,
    ) -> bool: ...

    def guardar(self, turno: Turno) -> None: ...


class RepositorioMaquinas(Protocol):
    """Consulta de máquinas por identificador y estado de servicio."""

    def por_id(self, id_maquina: str) -> Maquina | None: ...


class RepositorioReservas(Protocol):
    """Consulta y persistencia de reservas de máquinas."""

    def activas_de_estudiante(self, carne_estudiante: str) -> list[Reserva]: ...

    def de_estudiante_en_semana(
        self, carne_estudiante: str, inicio_semana: date
    ) -> list[Reserva]: ...

    def de_maquina_en_intervalo(
        self,
        id_maquina: str,
        inicio: datetime,
        fin: datetime,
    ) -> list[Reserva]: ...

    def guardar(self, reserva: Reserva) -> Reserva: ...


class GeneradorIdReserva(Protocol):
    """Contrato para obtener el identificador de una reserva."""

    def generar(self) -> str: ...

class AutorizadorLaboratorios(Protocol):
    """Verifica los permisos de los coordinadores sobre los laboratorios."""

    def puede_administrar_laboratorio(
        self,
        id_coordinador: str,
        id_laboratorio: str,
    ) -> bool: ...
