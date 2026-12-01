"""Aptitud 1: dependencias hacia el núcleo y ausencia de E/S real en el dominio.

Control estático de imports y referencias directas; no es un sandbox de Python.
"""
from __future__ import annotations

import ast
from importlib.util import resolve_name
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parents[2] / "compulab"
RAIZ_DOMINIO = RAIZ / "dominio"
RAIZ_APLICACION = RAIZ / "aplicacion"

# Lista explícita de bibliotecas puras autorizadas; ampliar deliberadamente si cambia el diseño.
MODULOS_PUROS = {
    "__future__", "abc", "collections", "dataclasses", "datetime", "decimal",
    "enum", "functools", "itertools", "math", "operator", "typing", "types",
    "re", "fractions", "copy", "zoneinfo", "calendar", "bisect", "heapq",
}
CAPAS_PERMITIDAS = {
    "dominio": {"dominio"},
    "aplicacion": {"dominio", "aplicacion"},
}
# CU1 genera UUID en aplicación; no se autoriza en el dominio.
MODULOS_APLICACION = {"uuid"}
NOMBRES_PROHIBIDOS = {"open", "__import__", "eval", "exec", "compile", "__builtins__", "breakpoint"}
RELOJ_REAL = {"datetime.datetime.now", "datetime.datetime.utcnow", "datetime.date.today"}


def _imports(nodo: ast.AST, paquete: str) -> list[tuple[str, str]]:
    if isinstance(nodo, ast.Import):
        return [(a.asname or a.name.split('.')[0], a.name) for a in nodo.names]
    if isinstance(nodo, ast.ImportFrom):
        modulo = nodo.module or ""
        if nodo.level:
            try:
                modulo = resolve_name('.' * nodo.level + modulo, paquete)
            except ImportError:
                modulo = "<relativo-invalido>"
        return [(a.asname or a.name, f"{modulo}.{a.name}") for a in nodo.names]
    return []


def _permitido(nombre: str, capa: str) -> bool:
    partes = nombre.split('.')
    if partes[0] == "compulab":
        return len(partes) > 1 and partes[1] in CAPAS_PERMITIDAS[capa]
    return partes[0] in MODULOS_PUROS or (
        capa == "aplicacion" and partes[0] in MODULOS_APLICACION
    )


def _referencia(nodo: ast.AST, aliases: dict[str, str]) -> str:
    if isinstance(nodo, ast.Name):
        return aliases.get(nodo.id, nodo.id)
    if isinstance(nodo, ast.Attribute):
        return _referencia(nodo.value, aliases) + '.' + nodo.attr
    return ""


def verificar_regla_dependencia(directorio: Path, capa: str = "dominio") -> list[str]:
    """Inspecciona una capa, incluidos imports relativos, alias y subpaquetes."""
    if not directorio.is_dir() or not list(directorio.rglob("*.py")):
        return [f"Capa ausente o vacía: {directorio}"]
    errores = []
    for archivo in sorted(directorio.rglob("*.py")):
        paquete = '.'.join(["compulab", capa, *archivo.relative_to(directorio).parts[:-1]])
        arbol = ast.parse(archivo.read_text(encoding="utf-8"), filename=str(archivo))
        aliases = {}
        for nodo in ast.walk(arbol):
            for local, nombre in _imports(nodo, paquete):
                if not _permitido(nombre, capa) or nombre.endswith('.*'):
                    errores.append(f"{archivo.name}:{nodo.lineno} import prohibido: {nombre}")
                # import a.b sin alias enlaza a, no a.b.
                aliases[local] = (nombre.split('.')[0] if isinstance(nodo, ast.Import)
                                  and local == nombre.split('.')[0] else nombre)
        for nodo in ast.walk(arbol):
            if not isinstance(nodo, (ast.Name, ast.Attribute)) or not isinstance(nodo.ctx, ast.Load):
                continue
            referencia = _referencia(nodo, aliases)
            if referencia in NOMBRES_PROHIBIDOS or referencia in RELOJ_REAL:
                errores.append(f"{archivo.name}:{nodo.lineno} referencia prohibida: {referencia}")
    return errores


def test_fitness_dominio_cumple_regla_de_dependencia():
    assert not (errores := verificar_regla_dependencia(RAIZ_DOMINIO)), '\n'.join(errores)


def test_fitness_aplicacion_no_depende_de_infraestructura():
    assert not (errores := verificar_regla_dependencia(RAIZ_APLICACION, "aplicacion")), '\n'.join(errores)


@pytest.mark.parametrize("capa,codigo", [
    ("dominio", "import psycopg2"),
    ("dominio", "from compulab import infraestructura"),
    ("dominio", "from ..aplicacion import asignar_turno"),
    ("dominio", "from datetime import datetime as D\nf = D.now"),
    ("dominio", "import datetime as d\nf = d.date.today()"),
    ("dominio", "import time\ntime.time()"),
    ("dominio", "f = open"),
    ("dominio", "__import__('os')"),
    ("dominio", "import importlib"),
    ("dominio", "import random"),
    ("dominio", "import smtplib"),
    ("dominio", "import uuid"),
    ("dominio", "import logging"),
    ("dominio", "import asyncio"),
    ("aplicacion", "from compulab import infraestructura"),
    ("aplicacion", "from ..infraestructura import dobles"),
    ("aplicacion", "import compulab.infraestructura.dobles as d"),
    ("aplicacion", "from compulab.infraestructura import dobles"),
    ("aplicacion", "import requests"),
])
def test_fitness_regla_de_dependencia_detecta_violacion_plantada(tmp_path, capa, codigo):
    (tmp_path / "contaminado.py").write_text(codigo, encoding="utf-8")
    assert verificar_regla_dependencia(tmp_path, capa), codigo


@pytest.mark.parametrize("capa,codigo", [
    ("dominio", "from .errores import ErrorDeDominio\nfrom decimal import Decimal"),
    ("aplicacion", "from ..dominio import horarios\nfrom uuid import uuid4"),
    ("aplicacion", "def ejecutar(reloj):\n    return reloj.ahora()"),
])
def test_fitness_permite_dependencias_validas(tmp_path, capa, codigo):
    (tmp_path / "valido.py").write_text(codigo, encoding="utf-8")
    assert verificar_regla_dependencia(tmp_path, capa) == []
