"""Aptitud 2: estado de dominio privado y precisión sin float.

Inspección estática de escrituras directas, no garantía de inmutabilidad en ejecución.
"""
from __future__ import annotations

import ast
from pathlib import Path

import pytest

RAIZ_DOMINIO = Path(__file__).resolve().parents[2] / "compulab" / "dominio"


def _es_excepcion_o_protocolo(clase: ast.ClassDef) -> bool:
    return any((base.id if isinstance(base, ast.Name) else
                base.attr if isinstance(base, ast.Attribute) else "")
               in {"Exception", "ErrorDeDominio", "Protocol", "Enum"}
               for base in clase.bases)


def _receptor(nodo: ast.AST, receptor: str) -> bool:
    return isinstance(nodo, ast.Name) and nodo.id == receptor


def _revisar_clase(archivo: str, clase: ast.ClassDef) -> list[str]:
    errores = []
    for metodo in clase.body:
        if not isinstance(metodo, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        if any(isinstance(d, ast.Name) and d.id in {"staticmethod", "classmethod"} for d in metodo.decorator_list):
            continue
        args = metodo.args.posonlyargs + metodo.args.args
        if not args:
            continue
        receptor = args[0].arg
        for nodo in ast.walk(metodo):
            atributo = None
            if (isinstance(nodo, ast.Attribute) and isinstance(nodo.ctx, (ast.Store, ast.Del))
                    and _receptor(nodo.value, receptor)):
                atributo = nodo.attr
            elif isinstance(nodo, ast.Call):
                funcion = nodo.func
                es_setattr = isinstance(funcion, ast.Name) and funcion.id in {"setattr", "delattr"}
                es_setattr |= isinstance(funcion, ast.Attribute) and funcion.attr in {"__setattr__", "__delattr__", "setattr", "delattr"}
                if es_setattr and len(nodo.args) >= 2 and _receptor(nodo.args[0], receptor):
                    nombre = nodo.args[1]
                    atributo = nombre.value if isinstance(nombre, ast.Constant) and isinstance(nombre.value, str) else "<dinámico>"
                elif (isinstance(funcion, ast.Attribute) and funcion.attr in {"__setattr__", "__delattr__"}
                      and _receptor(funcion.value, receptor) and nodo.args):
                    nombre = nodo.args[0]
                    atributo = nombre.value if isinstance(nombre, ast.Constant) and isinstance(nombre.value, str) else "<dinámico>"
            if atributo is not None and not atributo.startswith('_'):
                errores.append(f"{archivo}:{nodo.lineno} {clase.name}.{metodo.name}: atributo público {receptor}.{atributo}")
    return errores


def verificar_integridad_dominio(directorio_dominio: Path) -> list[str]:
    if not directorio_dominio.is_dir() or not list(directorio_dominio.rglob('*.py')):
        return [f"Dominio ausente o vacío: {directorio_dominio}"]
    errores = []
    for archivo in sorted(directorio_dominio.rglob('*.py')):
        arbol = ast.parse(archivo.read_text(encoding='utf-8'), filename=str(archivo))
        for nodo in ast.walk(arbol):
            if isinstance(nodo, ast.ClassDef) and not _es_excepcion_o_protocolo(nodo):
                errores.extend(_revisar_clase(archivo.name, nodo))
            if ((isinstance(nodo, ast.Name) and nodo.id == 'float')
                or (isinstance(nodo, ast.Attribute) and nodo.attr == 'float')
                or (isinstance(nodo, ast.alias) and nodo.name == 'float')):
                errores.append(f"{archivo.name}:{getattr(nodo, 'lineno', '?')} usa 'float'; utilizar Decimal")
            elif isinstance(nodo, ast.Constant) and isinstance(nodo.value, float):
                errores.append(f"{archivo.name}:{nodo.lineno} literal flotante '{nodo.value}'")
    return errores


def test_fitness_dominio_cumple_encapsulamiento_y_precision():
    assert not (errores := verificar_integridad_dominio(RAIZ_DOMINIO)), '\n'.join(errores)


@pytest.mark.parametrize('codigo', [
    'class Entidad:\n    def __init__(self):\n        self.monto = 1',
    'class Entidad:\n    def cambiar(self):\n        self.monto = 1',
    'class Entidad:\n    def cambiar(self):\n        self.a, self._b = (1, 2)',
    'class Entidad:\n    def cambiar(self):\n        self.a += 1',
    'class Entidad:\n    def cambiar(self):\n        setattr(self, "monto", 1)',
    'class Entidad:\n    def cambiar(self, campo):\n        setattr(self, campo, 1)',
    'class Entidad:\n    def cambiar(self):\n        object.__setattr__(self, "monto", 1)',
    'class Entidad:\n    def cambiar(self):\n        self.__setattr__("monto", 1)',
    'class Exterior:\n    class Interior:\n        def __init__(self):\n            self.monto = 1',
    'def calcular():\n    return float(1)',
    'def calcular():\n    return 0.5',
    'from builtins import float as F',
])
def test_fitness_integridad_dominio_detecta_violacion_plantada(tmp_path, codigo):
    (tmp_path / 'maquinas.py').write_text(codigo, encoding='utf-8')
    assert verificar_integridad_dominio(tmp_path), codigo


def test_fitness_integridad_permite_estado_privado_y_decimal(tmp_path):
    (tmp_path / 'entidad.py').write_text(
        'from decimal import Decimal\nclass Entidad:\n'
        '    def __init__(self):\n        self._monto = Decimal("0.5")\n'
        '    @property\n    def monto(self):\n        return self._monto\n'
        '    def cambiar(self):\n        self._monto = Decimal("1.25")\n', encoding='utf-8')
    assert verificar_integridad_dominio(tmp_path) == []
