import { NOMBRE_EMPRESA, LEMA, ZONA, TELEFONO_INTL } from "./config.js";
import { iniciarSitio } from "./animaciones.js";
import { iniciarSeccionesFase2 } from "./secciones.js";
import { iniciarSeccionesFase3 } from "./fase3.js";
import { iniciarSeccionesFase4 } from "./fase4.js";

function rellenarDatosNegocio() {
	document.querySelectorAll("[data-rellenar-nombre]").forEach((el) => {
		if (el.tagName === "IMG") el.alt = NOMBRE_EMPRESA;
		else el.textContent = NOMBRE_EMPRESA;
	});
	document.querySelectorAll("[data-rellenar-lema]").forEach((el) => (el.textContent = LEMA));
	document.querySelectorAll("[data-rellenar-zona]").forEach((el) => (el.textContent = ZONA));

	// igual que data-rellenar-nombre, pero en mayusculas con la "y" de "RyA" en
	// minuscula y dorada (el CSS ya no fuerza uppercase para no capitalizar esa "y")
	document.querySelectorAll("[data-rellenar-nombre-oro]").forEach((el) => {
		el.innerHTML = NOMBRE_EMPRESA.toUpperCase().replace("RYA", 'R<span class="dorado">y</span>A');
	});
}

function insertarSchemaOrg() {
	const script = document.createElement("script");
	script.type = "application/ld+json";
	script.textContent = JSON.stringify({
		"@context": "https://schema.org",
		"@type": "LocalBusiness",
		name: NOMBRE_EMPRESA,
		description: LEMA,
		telephone: TELEFONO_INTL,
		areaServed: ZONA,
	});
	document.head.appendChild(script);
}

rellenarDatosNegocio();
insertarSchemaOrg();
const { lenis } = iniciarSitio();
iniciarSeccionesFase2();
iniciarSeccionesFase3();
iniciarSeccionesFase4(lenis);
