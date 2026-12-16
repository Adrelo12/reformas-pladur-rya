// Genera el path SVG de la provincia de Sevilla a partir de es-atlas (IGN/INE, CC-BY 4.0).
// Script de un solo uso: no forma parte del build de la web, solo produce el "d" a pegar en index.html.
//
// Antes de ejecutarlo:
//   npm install --no-save topojson-client d3-geo
//   mkdir -p .tmp-geo && curl -sL https://unpkg.com/es-atlas/es/provinces.json -o .tmp-geo/provinces.json
//   node scripts/generar-mapa-sevilla.mjs
import { readFileSync } from "node:fs";
import * as topojson from "topojson-client";
import { geoMercator, geoPath } from "d3-geo";

const topo = JSON.parse(readFileSync(new URL("../.tmp-geo/provinces.json", import.meta.url)));
const geo = topojson.feature(topo, topo.objects.provinces);
const sevilla = geo.features.find((f) => f.properties.name === "Sevilla");
if (!sevilla) throw new Error("No se encontro Sevilla en el topojson");

const ANCHO = 300;
const ALTO = 260;
const MARGEN = 10;

const proyeccion = geoMercator().fitExtent(
	[
		[MARGEN, MARGEN],
		[ANCHO - MARGEN, ALTO - MARGEN],
	],
	sevilla
);

const path = geoPath(proyeccion).digits(1);
const d = path(sevilla);

// capital: Sevilla ciudad, 37.389 N, -5.984 O
const [cx, cy] = proyeccion([-5.984, 37.389]);

console.log("viewBox:", `0 0 ${ANCHO} ${ALTO}`);
console.log("punto capital (cx,cy):", cx.toFixed(1), cy.toFixed(1));
console.log("longitud del path:", d.length, "bytes");
console.log("---PATH---");
console.log(d);
