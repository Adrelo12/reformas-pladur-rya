const sharp = require("sharp");
const path = require("path");

const dirImg = path.join(__dirname, "..", "img");

async function iconos() {
	const svg = path.join(dirImg, "logo-icono.svg");
	await sharp(svg, { density: 384 }).resize(32, 32).png().toFile(path.join(dirImg, "favicon-32x32.png"));
	await sharp(svg, { density: 384 }).resize(180, 180).png().toFile(path.join(dirImg, "apple-touch-icon.png"));
}

async function transparencia() {
	const entrada = path.join(dirImg, "logo-original.png");
	const salida = path.join(dirImg, "logo-original-transparente.png");
	const { data, info } = await sharp(entrada).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const { width, height, channels } = info;
	const umbral = 30; // tolerancia para considerar un pixel "fondo blanco"

	const distanciaBlanco = (i) => {
		const r = data[i], g = data[i + 1], b = data[i + 2];
		return Math.sqrt((255 - r) ** 2 + (255 - g) ** 2 + (255 - b) ** 2);
	};

	// flood fill desde los bordes: solo quita el blanco conectado al fondo,
	// nunca el blanco "interior" (techo, paneles) aunque tenga el mismo color
	const visitado = new Uint8Array(width * height);
	const pila = [];
	for (let x = 0; x < width; x++) {
		pila.push(x, width * (height - 1) + x);
	}
	for (let y = 0; y < height; y++) {
		pila.push(y * width, y * width + (width - 1));
	}

	while (pila.length) {
		const p = pila.pop();
		if (p < 0 || p >= width * height || visitado[p]) continue;
		const i = p * channels;
		if (distanciaBlanco(i) >= umbral) continue;
		visitado[p] = 1;
		const x = p % width, y = (p / width) | 0;
		if (x > 0) pila.push(p - 1);
		if (x < width - 1) pila.push(p + 1);
		if (y > 0) pila.push(p - width);
		if (y < height - 1) pila.push(p + width);
	}

	// apertura morfologica (erosionar y luego dilatar) para cortar los puentes
	// de 1-2 pixeles (antialiasing) que colarian huecos como el de la "A"
	const erosionar = (mascara) => {
		const salida = new Uint8Array(mascara.length);
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const p = y * width + x;
				if (!mascara[p]) continue;
				const arriba = y > 0 ? mascara[p - width] : 1;
				const abajo = y < height - 1 ? mascara[p + width] : 1;
				const izq = x > 0 ? mascara[p - 1] : 1;
				const der = x < width - 1 ? mascara[p + 1] : 1;
				salida[p] = arriba && abajo && izq && der ? 1 : 0;
			}
		}
		return salida;
	};
	const dilatar = (mascara) => {
		const salida = new Uint8Array(mascara.length);
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const p = y * width + x;
				const arriba = y > 0 ? mascara[p - width] : 0;
				const abajo = y < height - 1 ? mascara[p + width] : 0;
				const izq = x > 0 ? mascara[p - 1] : 0;
				const der = x < width - 1 ? mascara[p + 1] : 0;
				salida[p] = mascara[p] || arriba || abajo || izq || der ? 1 : 0;
			}
		}
		return salida;
	};

	let mascara = visitado;
	for (let n = 0; n < 2; n++) mascara = erosionar(mascara);
	for (let n = 0; n < 2; n++) mascara = dilatar(mascara);
	for (let p = 0; p < mascara.length; p++) mascara[p] = mascara[p] && visitado[p];

	for (let p = 0; p < width * height; p++) {
		if (!mascara[p]) continue;
		const i = p * channels;
		const distancia = distanciaBlanco(i);
		data[i + 3] = distancia < umbral * 0.5 ? 0 : Math.round(255 * (distancia - umbral * 0.5) / (umbral * 0.5));
	}

	await sharp(data, { raw: { width, height, channels } }).png().toFile(salida);
}

(async () => {
	await iconos();
	await transparencia();
	console.log("imagenes generadas");
})();
