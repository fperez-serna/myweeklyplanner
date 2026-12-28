# Pruebas de My Weekly Planner

Todas usan un Firebase falso con datos inventados. La red hacia afuera está bloqueada.

## Qué se instala

1. [Node.js](https://nodejs.org) (probado con la versión 26).
2. Google Chrome.
3. Las dependencias, una sola vez (esto sí necesita internet):

```sh
cd tests
npm ci
```

## Qué comando se corre

Desde la carpeta `tests/`:

```sh
npm test
```

Tarda alrededor de un minuto.

## Qué se ve cuando todo sale bien

- En "Sin navegador", al final dice `fail 0`.
- En "En Chrome", cada caso tiene una ✔ y al final sale `188/188 bien` (el número sube al agregar casos).
- La última línea dice `TODO BIEN`.

Si algo falla, el caso sale con ✖ y la última línea dice `HAY FALLAS`.

## Correr solo una parte

```sh
# solo algunos casos en Chrome (el número con el que empieza su nombre)
node --require ./apoyo/sin-red.js navegador/todas.js 17 19

# solo las que no usan navegador
node --require ./apoyo/sin-red.js --test sin-navegador/app.test.js
```

Para probar otra copia de la app: `ROOT=/ruta/a/la/copia npm test`.

## Qué hay en cada carpeta

- `sin-navegador/`: la app cargada en Node, para cuentas y guardado.
- `navegador/`: la app en Chrome, cada caso en tamaño celular y computadora.
- `apoyo/`: el Firebase falso y el bloqueo de red.

Cuando arregles algo, agrega su caso aquí. No pongas datos reales, correos, llaves ni capturas: el repositorio es público.
