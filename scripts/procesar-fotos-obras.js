// Genera las imagenes optimizadas de img/obras/ a partir de fotos-originales/
// (no versionado). Ejecutar con: node scripts/procesar-fotos-obras.js
const sharp = require("sharp");
const path = require("path");

const ORIGEN = path.join(__dirname, "..", "fotos-originales");
const DESTINO = path.join(__dirname, "..", "img", "obras");

// nombre final -> { archivo origen, recorte opcional { left, top, width, height } }
const FOTOS = {
	"techo-foseado-salon": { archivo: "WhatsApp Image 2026-12-10 at 23.36.49.jpeg" },
	"techo-foseado-iluminacion": { archivo: "WhatsApp Image 2026-12-10 at 23.37.04.jpeg" },
	"techo-curvo-placas": { archivo: "WhatsApp Image 2026-12-10 at 23.37.06 (1).jpeg" },
	"techo-curvo-estructura": { archivo: "WhatsApp Image 2026-12-10 at 23.37.08 (1).jpeg" },
	"techo-aislamiento-perfiles": { archivo: "WhatsApp Image 2026-12-11 at 06.45.05.jpeg" },
	"libreria-pladur": { archivo: "WhatsApp Image 2026-12-11 at 06.45.05 (1).jpeg" },
	"mueble-estructura-perfiles": { archivo: "WhatsApp Image 2026-12-11 at 06.45.06 (2).jpeg" },
	"mueble-tv-huecos": { archivo: "WhatsApp Image 2026-12-11 at 06.45.06 (3).jpeg" },
	"tabique-doble-altura": { archivo: "WhatsApp Image 2026-12-11 at 06.45.06 (5).jpeg" },
	"arcos-placas": { archivo: "WhatsApp Image 2026-12-11 at 06.45.07 (1).jpeg" },
	"arcos-focos": { archivo: "WhatsApp Image 2026-12-11 at 06.45.07 (2).jpeg" },
	"ventana-circular": { archivo: "WhatsApp Image 2026-12-11 at 06.47.08.jpeg" },
	// recorte: quita la persona al fondo, a la derecha, junto a la cocina
	"mueble-tv-exento": { archivo: "WhatsApp Image 2026-12-10 at 23.24.01.jpeg", recorte: { left: 0, top: 0, width: 980, height: 1600 } },
	"aislamiento-entre-perfiles": { archivo: "WhatsApp Image 2026-12-10 at 23.27.45.jpeg" },
	"marco-tallado-estructura": { archivo: "WhatsApp Image 2026-12-11 at 07.21.28.jpeg" },
	"marco-tallado-placas": { archivo: "WhatsApp Image 2026-12-11 at 07.21.28 (1).jpeg" },
	"techo-juntas": { archivo: "WhatsApp Image 2026-12-11 at 07.21.28 (4).jpeg" },
};

async function procesar(nombre, { archivo, recorte }) {
	const origen = path.join(ORIGEN, archivo);
	let base = sharp(origen).rotate(); // aplica la orientacion EXIF antes de descartar metadatos
	if (recorte) base = base.extract(recorte);
	const buffer = await base.toBuffer();

	await sharp(buffer).resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(DESTINO, `${nombre}.webp`));

	await sharp(buffer).resize(600, 600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(DESTINO, `${nombre}-600.webp`));

	console.log(`ok: ${nombre}`);
}

async function main() {
	for (const [nombre, datos] of Object.entries(FOTOS)) {
		await procesar(nombre, datos);
	}
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
