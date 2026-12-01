# RASTER

**Un producto de Mamut Herd.** Todo es pantalla.

RASTER proyecta juegos y arte animado en paredes de bares y eventos. Este repositorio es el software:

- **Pantalla** (`apps/screen`): lo que se proyecta.
- **Control** (`apps/controller`): se abre en el celular escaneando un QR.
- **Servidor** (`server`): conecta todo en la red local, sin internet.

## Por dónde empezar

| Documento | Para qué |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Reglas de trabajo (también para Claude Code). |
| [docs/BITACORA.md](docs/BITACORA.md) | Qué se hizo y qué sigue. Empieza por la última entrada. |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Etapas y pruebas de cierre. |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Cómo está organizado el código. |
| [docs/DISENO.md](docs/DISENO.md) | Reglas visuales de pantalla, control y panel. |
| [docs/PRUEBAS.md](docs/PRUEBAS.md) | Cómo se prueba. |
| [docs/DECISIONES.md](docs/DECISIONES.md) | Decisiones de arquitectura y diseño. |
| [docs/juegos/ESTELA.md](docs/juegos/ESTELA.md) | Diseño del primer juego. |
| [docs/marca/](docs/marca/) | Identidad visual: tokens, logos, animaciones. |
| [docs/producto/](docs/producto/) | Ficha comercial y textos para la web de Mamut Herd. |

## Comandos (desde la Etapa 0)

```
pnpm dev        # servidor, pantalla y control a la vez
pnpm test       # pruebas de lógica
pnpm test:e2e   # partida simulada con Playwright
pnpm lint       # estilo y tipos
```

Con Claude Code: `/empezar` para arrancar una sesión, `/bitacora` para cerrarla.

## Arrancar

```
pnpm install
pnpm dev
```

- Pantalla: `http://localhost:5173` en el computador (F11 para pantalla completa).
- Control: escanear el QR de la pantalla con el celular (mismo wifi). Si no abre, ver "Cómo conectarlos" en [docs/PRUEBAS.md](docs/PRUEBAS.md).
- En el computador también se puede probar el control: `http://localhost:5174/?sala=CÓDIGO` y las flechas del teclado.
