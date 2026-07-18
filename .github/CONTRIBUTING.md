# Guía de contribución

Este es un proyecto individual, pero sigue el mismo flujo que se usaría en un equipo.

## Ramas

- `main` — siempre desplegable. Protegida: no se pushea directo, todo entra por Pull Request.
- `feature/<nombre-corto>` — para funcionalidades nuevas. Ej: `feature/auth-jwt`.
- `fix/<nombre-corto>` — para corrección de bugs. Ej: `fix/stock-negativo`.
- `chore/<nombre-corto>` — para tareas de mantenimiento (config, dependencias, CI). Ej: `chore/setup-ci`.

## Commits — Conventional Commits

Formato: `tipo(alcance opcional): descripción en presente`

| Tipo | Uso |
|---|---|
| `feat` | Funcionalidad nueva |
| `fix` | Corrección de bug |
| `docs` | Solo documentación |
| `style` | Formato, sin cambios de lógica (ej: Prettier) |
| `refactor` | Cambio de código que no arregla un bug ni agrega feature |
| `test` | Agregar o corregir tests |
| `chore` | Config, dependencias, CI, tareas varias |

Ejemplos:
```
feat(products): agregar filtro por rango de precio
fix(cart): corregir cálculo de total con cantidades decimales
chore(ci): agregar workflow de lint y build
docs: actualizar README con instrucciones de Docker
```

## Flujo de trabajo

1. Crear rama desde `main`: `git checkout -b feature/nombre-corto`
2. Commitear en pasos chicos y descriptivos.
3. Abrir un Pull Request hacia `main`, completando el template.
4. Esperar a que CI pase en verde.
5. Mergear con "Squash and merge" para mantener `main` prolijo.