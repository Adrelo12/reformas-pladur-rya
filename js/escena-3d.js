import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SAOPass } from "three/addons/postprocessing/SAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Brush, Evaluator, SUBTRACTION } from "three-bvh-csg";

const COLOR_GALVANIZADO = 0xc9cdd1;
const COLOR_PLACA_CRUDA = 0xdcd6c8;
const COLOR_PLACA_PINTADA = 0xf4f2ee;
const COLOR_PARED_SALA = 0xe6e1d8;
const COLOR_LED = 0xd6a814;
const COLOR_FONDO = 0xe6e1d8;

const ALTO_MUEBLE = 2.6;
const ANCHO_MUEBLE = 3.0;
const FONDO_MUEBLE = 0.4;
const Y_SUELO = 0;
const Y_TECHO = 2.75;
const Z_PARED_FONDO = -2.6;
const X_PARED_IZQ = -3.4;
const X_PARED_DER = 3.4;
const Z_FRENTE_SALA = 3.0;

/* ===== TEXTURAS GENERADAS POR CANVAS ===== */
function crearTexturaRuido({ base, variacion, fibras }) {
	const tam = 256;
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = tam;
	const ctx = canvas.getContext("2d");
	ctx.fillStyle = base;
	ctx.fillRect(0, 0, tam, tam);

	const imagen = ctx.getImageData(0, 0, tam, tam);
	for (let i = 0; i < imagen.data.length; i += 4) {
		const ruido = (Math.random() - 0.5) * variacion;
		imagen.data[i] += ruido;
		imagen.data[i + 1] += ruido;
		imagen.data[i + 2] += ruido;
	}
	ctx.putImageData(imagen, 0, 0);

	if (fibras) {
		ctx.globalAlpha = 0.05;
		ctx.strokeStyle = "#000000";
		for (let i = 0; i < 50; i++) {
			const y = Math.random() * tam;
			ctx.beginPath();
			ctx.moveTo(0, y);
			ctx.lineTo(tam, y + (Math.random() - 0.5) * 8);
			ctx.stroke();
		}
	}

	const textura = new THREE.CanvasTexture(canvas);
	textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
	return textura;
}

function crearTexturaTarima() {
	const w = 512, h = 512;
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");

	// base un poco mas oscura: los huecos de 2px entre lamas se ven como junta fina,
	// no como una linea negra marcada
	ctx.fillStyle = "rgb(132,131,129)";
	ctx.fillRect(0, 0, w, h);

	const alturaLama = 100;
	const anchoLama = 480;
	for (let fila = 0; fila < Math.ceil(h / alturaLama); fila++) {
		const desfase = (fila % 2) * (anchoLama / 2);
		for (let x = -anchoLama; x < w + anchoLama; x += anchoLama) {
			const tono = 154 + Math.round((Math.random() - 0.5) * 14);
			ctx.fillStyle = `rgb(${tono},${tono},${tono + 2})`;
			ctx.fillRect(x + desfase + 2, fila * alturaLama + 2, anchoLama - 3, alturaLama - 3);

			// veta longitudinal muy suave, a lo largo de la lama
			ctx.globalAlpha = 0.06;
			ctx.strokeStyle = "#000000";
			for (let v = 0; v < 2; v++) {
				const y = fila * alturaLama + 10 + Math.random() * (alturaLama - 20);
				ctx.beginPath();
				ctx.moveTo(x + desfase + 4, y);
				ctx.lineTo(x + desfase + anchoLama - 4, y + (Math.random() - 0.5) * 6);
				ctx.stroke();
			}
			ctx.globalAlpha = 1;
		}
	}
	const textura = new THREE.CanvasTexture(canvas);
	textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
	textura.repeat.set(1.7, 1.7);
	return textura;
}

function crearTexturaParticula() {
	const tam = 64;
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = tam;
	const ctx = canvas.getContext("2d");
	const gradiente = ctx.createRadialGradient(tam / 2, tam / 2, 0, tam / 2, tam / 2, tam / 2);
	gradiente.addColorStop(0, "rgba(255,255,255,0.9)");
	gradiente.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = gradiente;
	ctx.fillRect(0, 0, tam, tam);
	return new THREE.CanvasTexture(canvas);
}

function crearTexturaHaz() {
	const w = 64, h = 256;
	const canvas = document.createElement("canvas");
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	const gradienteV = ctx.createLinearGradient(0, 0, 0, h);
	gradienteV.addColorStop(0, "rgba(255,247,225,0.4)");
	gradienteV.addColorStop(1, "rgba(255,247,225,0)");
	ctx.fillStyle = gradienteV;
	ctx.fillRect(0, 0, w, h);
	const gradienteH = ctx.createLinearGradient(0, 0, w, 0);
	gradienteH.addColorStop(0, "rgba(0,0,0,1)");
	gradienteH.addColorStop(0.5, "rgba(0,0,0,0)");
	gradienteH.addColorStop(1, "rgba(0,0,0,1)");
	ctx.globalCompositeOperation = "destination-out";
	ctx.fillStyle = gradienteH;
	ctx.fillRect(0, 0, w, h);
	return new THREE.CanvasTexture(canvas);
}

/* ===== HUECOS DEL MUEBLE (x,y = centro; "pasante" atraviesa todo el fondo) ===== */
const HUECOS = [
	{ id: "tv", x: -0.3, y: 1.8, ancho: 2.0, alto: 1.0, pasante: false },
	{ id: "balda", x: -0.3, y: 1.075, ancho: 2.0, alto: 0.15, pasante: false },
	{ id: "bajo", x: -0.3, y: 0.625, ancho: 2.2, alto: 0.35, pasante: false },
	{ id: "hornacina", x: 1.2, y: 1.3, ancho: 0.4, alto: 2.0, pasante: true },
];
const PROFUNDIDAD_HUECO = 0.37; // recovecos no pasantes: dejan pared trasera solida
const EPS_CSG = 0.02; // las cajas de resta sobresalen un poco para no dejar caras coplanares

/* ===== MUEBLE MACIZO: bloque unico con los huecos restados por CSG (sin rendijas) ===== */
function crearSolidoMueble() {
	const evaluador = new Evaluator();
	evaluador.useGroups = false;

	const base = new Brush(new THREE.BoxGeometry(ANCHO_MUEBLE, ALTO_MUEBLE, FONDO_MUEBLE));
	base.position.set(0, ALTO_MUEBLE / 2, 0);
	base.updateMatrixWorld();

	let solido = base;
	HUECOS.forEach((h) => {
		const profundidadCaja = h.pasante ? FONDO_MUEBLE + EPS_CSG * 2 : PROFUNDIDAD_HUECO + EPS_CSG;
		const zCaja = h.pasante ? 0 : FONDO_MUEBLE / 2 - PROFUNDIDAD_HUECO / 2 + EPS_CSG / 2;
		const caja = new Brush(new THREE.BoxGeometry(h.ancho, h.alto, profundidadCaja));
		caja.position.set(h.x, h.y, zCaja);
		caja.updateMatrixWorld();
		solido = evaluador.evaluate(solido, caja, SUBTRACTION);
	});

	// el resultado de evaluate() queda expresado en el espacio local del primer brush
	// (centrado en el origen); se hornea aqui el mismo desplazamiento para que la
	// geometria final use coordenadas absolutas de la sala (y=0 es el suelo)
	solido.geometry.translate(0, ALTO_MUEBLE / 2, 0);
	solido.geometry.computeVertexNormals();
	return solido.geometry;
}

export function iniciarEscenaHero({ contenedor, prefiereMenosMovimiento, esMovil }) {
	const escena = new THREE.Scene();
	escena.background = new THREE.Color(COLOR_FONDO);

	const camara = new THREE.PerspectiveCamera(esMovil ? 48 : 38, contenedor.clientWidth / contenedor.clientHeight, 0.1, 100);

	const renderizador = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
	renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderizador.setSize(contenedor.clientWidth, contenedor.clientHeight);
	renderizador.shadowMap.enabled = !esMovil;
	renderizador.shadowMap.type = THREE.PCFSoftShadowMap;
	renderizador.localClippingEnabled = true;
	renderizador.toneMapping = THREE.ACESFilmicToneMapping;
	renderizador.toneMappingExposure = 0.92;
	renderizador.outputColorSpace = THREE.SRGBColorSpace;
	contenedor.appendChild(renderizador.domElement);

	const pmremGenerator = new THREE.PMREMGenerator(renderizador);
	const entorno = new RoomEnvironment();
	escena.environment = pmremGenerator.fromScene(entorno, 0.04).texture;
	escena.environmentIntensity = 0.5;
	entorno.dispose();
	pmremGenerator.dispose();

	/* ===== LUCES: interior diurno con contraste, sin negros puros ===== */
	escena.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c4, 0.48));

	// luz principal: ventana lateral, intensa, con sombras suaves pero definidas
	const luzVentanaIzq = new THREE.DirectionalLight(0xfff1d6, esMovil ? 1.8 : 2.3);
	luzVentanaIzq.position.set(-3.2, 2.4, 1.6);
	luzVentanaIzq.target.position.set(0.2, 1.2, 0);
	luzVentanaIzq.castShadow = !esMovil;
	if (!esMovil) {
		luzVentanaIzq.shadow.mapSize.set(2048, 2048);
		luzVentanaIzq.shadow.camera.left = -4;
		luzVentanaIzq.shadow.camera.right = 4;
		luzVentanaIzq.shadow.camera.top = 4;
		luzVentanaIzq.shadow.camera.bottom = -4;
		luzVentanaIzq.shadow.bias = -0.002;
	}
	escena.add(luzVentanaIzq, luzVentanaIzq.target);

	// relleno frio, suave, desde el lado contrario: no debe competir con la sombra principal
	const luzVentanaDer = new THREE.DirectionalLight(0xeaf2ff, 0.55);
	luzVentanaDer.position.set(3, 2.2, -1.4);
	luzVentanaDer.target.position.set(-0.2, 1.2, 0);
	escena.add(luzVentanaDer, luzVentanaDer.target);

	const luzRelleno = new THREE.AmbientLight(0xffffff, 0.2);
	escena.add(luzRelleno);

	/* ===== SALA: SUELO, PAREDES, TECHO (DoubleSide, colores claros) ===== */
	const grupoSala = new THREE.Group();
	escena.add(grupoSala);

	const texturaSuelo = crearTexturaTarima();
	const suelo = new THREE.Mesh(
		new THREE.PlaneGeometry(X_PARED_DER - X_PARED_IZQ, Z_FRENTE_SALA - Z_PARED_FONDO),
		new THREE.MeshStandardMaterial({ color: 0xffffff, map: texturaSuelo, roughness: 0.75, metalness: 0, side: THREE.DoubleSide })
	);
	suelo.rotation.x = -Math.PI / 2;
	suelo.position.set(0, Y_SUELO, (Z_PARED_FONDO + Z_FRENTE_SALA) / 2);
	suelo.receiveShadow = !esMovil;
	grupoSala.add(suelo);

	const materialPared = new THREE.MeshStandardMaterial({ color: COLOR_PARED_SALA, roughness: 0.92, side: THREE.DoubleSide });

	const paredFondo = new THREE.Mesh(new THREE.PlaneGeometry(X_PARED_DER - X_PARED_IZQ, Y_TECHO), materialPared);
	paredFondo.position.set(0, Y_TECHO / 2, Z_PARED_FONDO);
	paredFondo.receiveShadow = !esMovil;
	grupoSala.add(paredFondo);

	const paredIzq = new THREE.Mesh(new THREE.PlaneGeometry(Z_FRENTE_SALA - Z_PARED_FONDO, Y_TECHO), materialPared);
	paredIzq.rotation.y = Math.PI / 2;
	paredIzq.position.set(X_PARED_IZQ, Y_TECHO / 2, (Z_PARED_FONDO + Z_FRENTE_SALA) / 2);
	grupoSala.add(paredIzq);

	const paredDer = new THREE.Mesh(new THREE.PlaneGeometry(Z_FRENTE_SALA - Z_PARED_FONDO, Y_TECHO), materialPared);
	paredDer.rotation.y = -Math.PI / 2;
	paredDer.position.set(X_PARED_DER, Y_TECHO / 2, (Z_PARED_FONDO + Z_FRENTE_SALA) / 2);
	grupoSala.add(paredDer);

	// zocalo fino
	const zocaloSuelo = new THREE.Mesh(
		new THREE.BoxGeometry(X_PARED_DER - X_PARED_IZQ, 0.08, 0.02),
		new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
	);
	zocaloSuelo.position.set(0, 0.04, Z_PARED_FONDO + 0.01);
	grupoSala.add(zocaloSuelo);

	// ventanas (marco + cristal translucido, dejan pasar la luz)
	function crearVentana(x, y, z, rotY, ancho, alto) {
		const grupo = new THREE.Group();
		grupo.position.set(x, y, z);
		grupo.rotation.y = rotY;

		const marco = new THREE.Mesh(
			new THREE.BoxGeometry(ancho + 0.08, alto + 0.08, 0.04),
			new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
		);
		grupo.add(marco);

		const cristal = new THREE.Mesh(
			new THREE.PlaneGeometry(ancho, alto),
			new THREE.MeshPhysicalMaterial({ color: 0xeaf4ff, transparent: true, opacity: 0.22, roughness: 0.1, side: THREE.DoubleSide })
		);
		cristal.position.z = 0.03;
		grupo.add(cristal);

		return grupo;
	}
	grupoSala.add(crearVentana(X_PARED_IZQ + 0.03, 1.5, 0.6, Math.PI / 2, 1.3, 2.1));
	grupoSala.add(crearVentana(X_PARED_DER - 0.03, 1.5, -0.8, -Math.PI / 2, 1.1, 1.8));

	// cortina de lino translucida en la ventana izquierda, con ligero movimiento
	const geometriaCortina = new THREE.PlaneGeometry(1.3, 2.3, 10, 1);
	const cortina = new THREE.Mesh(
		geometriaCortina,
		new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
	);
	cortina.rotation.y = Math.PI / 2;
	cortina.position.set(X_PARED_IZQ + 0.1, 1.45, 1.1);
	grupoSala.add(cortina);
	const posicionesCortina = geometriaCortina.attributes.position.array.slice();

	// techo con focos empotrados
	const techo = new THREE.Mesh(
		new THREE.PlaneGeometry(X_PARED_DER - X_PARED_IZQ, Z_FRENTE_SALA - Z_PARED_FONDO),
		new THREE.MeshStandardMaterial({ color: 0xece6da, roughness: 0.95, side: THREE.DoubleSide })
	);
	techo.rotation.x = Math.PI / 2;
	techo.position.set(0, Y_TECHO, (Z_PARED_FONDO + Z_FRENTE_SALA) / 2);
	grupoSala.add(techo);

	const materialFocoTecho = new THREE.MeshStandardMaterial({ color: 0xf2f0eb, emissive: 0xfff3d6, emissiveIntensity: 0 });
	const focosTecho = [];
	[-1.8, 0, 1.8].forEach((x) => {
		const foco = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20), materialFocoTecho);
		foco.position.set(x, Y_TECHO - 0.015, 0.6);
		grupoSala.add(foco);
		focosTecho.push(foco);
		const luzFoco = new THREE.PointLight(0xfff3d6, 0, 4.5, 2);
		luzFoco.position.set(x, Y_TECHO - 0.3, 0.6);
		grupoSala.add(luzFoco);
		focosTecho.push(luzFoco);
	});

	// haz de luz suave desde la ventana izquierda + polvo en suspension
	let haz = null, particulas = null;
	if (!esMovil && !prefiereMenosMovimiento) {
		haz = new THREE.Mesh(
			new THREE.PlaneGeometry(1.6, 3.6),
			new THREE.MeshBasicMaterial({ map: crearTexturaHaz(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
		);
		haz.position.set(-1.6, 1.8, 1.2);
		haz.rotation.set(0, 0.4, -0.5);
		escena.add(haz);

		const numParticulas = 70;
		const posiciones = new Float32Array(numParticulas * 3);
		for (let i = 0; i < numParticulas; i++) {
			posiciones[i * 3] = -2.4 + Math.random() * 2.4;
			posiciones[i * 3 + 1] = Math.random() * 2.3;
			posiciones[i * 3 + 2] = Math.random() * 2.4 - 0.6;
		}
		const geometriaParticulas = new THREE.BufferGeometry();
		geometriaParticulas.setAttribute("position", new THREE.BufferAttribute(posiciones, 3));
		particulas = new THREE.Points(
			geometriaParticulas,
			new THREE.PointsMaterial({ size: 0.018, map: crearTexturaParticula(), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })
		);
		escena.add(particulas);
	}

	/* ===== MUEBLE: bloque macizo unico (CSG), sin juntas ni piezas sueltas ===== */
	const grupoObra = new THREE.Group();
	escena.add(grupoObra);

	const geometriaSolido = crearSolidoMueble();

	// fase "esqueleto": solo las aristas del bloque final, para que la estructura
	// tenga exactamente la misma forma que el mueble terminado (sin inventar otra geometria)
	const materialEsqueleto = new THREE.LineBasicMaterial({ color: COLOR_GALVANIZADO, transparent: true, opacity: 0 });
	const esqueleto = new THREE.LineSegments(new THREE.EdgesGeometry(geometriaSolido, 20), materialEsqueleto);
	grupoObra.add(esqueleto);

	// fase "placas" -> "pintura": el bloque macizo, revelado de abajo arriba con un plano de recorte
	// (asi nunca se ve una cara abierta: es un unico solido, no piezas independientes)
	const materialSolido = new THREE.MeshStandardMaterial({ color: COLOR_PLACA_CRUDA, roughness: 0.9 });
	const planoRecorte = new THREE.Plane(new THREE.Vector3(0, -1, 0), -0.05);
	materialSolido.clippingPlanes = [planoRecorte];
	materialSolido.clipShadows = true;
	const solido = new THREE.Mesh(geometriaSolido, materialSolido);
	solido.visible = false;
	solido.castShadow = !esMovil;
	solido.receiveShadow = !esMovil;
	grupoObra.add(solido);

	// tapa fina que sella el corte mientras se "construye" de abajo arriba
	const materialTapa = new THREE.MeshStandardMaterial({ color: COLOR_PLACA_CRUDA, roughness: 0.9, side: THREE.DoubleSide });
	const tapaConstruccion = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO_MUEBLE, FONDO_MUEBLE), materialTapa);
	tapaConstruccion.rotation.x = -Math.PI / 2;
	tapaConstruccion.visible = false;
	grupoObra.add(tapaConstruccion);

	/* ===== TIRAS LED DORADAS DENTRO DE LOS HUECOS (no pasantes) ===== */
	const materialLed = new THREE.MeshStandardMaterial({ color: 0x3a2f12, emissive: COLOR_LED, emissiveIntensity: 0 });
	const ledsHueco = HUECOS.filter((h) => !h.pasante).map((h) => {
		const tira = new THREE.Mesh(new THREE.BoxGeometry(h.ancho - 0.06, 0.02, 0.02), materialLed);
		tira.position.set(h.x, h.y + h.alto / 2 - 0.03, FONDO_MUEBLE / 2 - 0.02);
		grupoObra.add(tira);
		return tira;
	});

	/* ===== CAMARA: 3/4 -> FRONTAL ===== */
	const camPosInicio = esMovil ? new THREE.Vector3(1.9, 2.0, 4.6) : new THREE.Vector3(2.6, 2.0, 4.2);
	const camPosFin = esMovil ? new THREE.Vector3(0, 1.45, 4.5) : new THREE.Vector3(0, 1.5, 3.6);
	const miraFija = new THREE.Vector3(-0.1, 1.35, 0);

	const posObjetivo = camPosInicio.clone();
	camara.position.copy(posObjetivo);
	const miraActual = miraFija.clone();

	let paralaje = { x: 0, y: 0 };
	const estadoActual = { esqueleto: 0, placas: 0, pintura: 0, luces: 0 };

	/* ===== PROYECCION DEL HUECO DE TV A PANTALLA (para el texto HTML) ===== */
	const huecoTV = HUECOS[0];
	const margenTexto = 0.08;
	const esquinasHueco = [
		new THREE.Vector3(huecoTV.x - huecoTV.ancho / 2 + margenTexto, huecoTV.y - huecoTV.alto / 2 + margenTexto, FONDO_MUEBLE / 2 + 0.02),
		new THREE.Vector3(huecoTV.x + huecoTV.ancho / 2 - margenTexto, huecoTV.y - huecoTV.alto / 2 + margenTexto, FONDO_MUEBLE / 2 + 0.02),
		new THREE.Vector3(huecoTV.x + huecoTV.ancho / 2 - margenTexto, huecoTV.y + huecoTV.alto / 2 - margenTexto, FONDO_MUEBLE / 2 + 0.02),
		new THREE.Vector3(huecoTV.x - huecoTV.ancho / 2 + margenTexto, huecoTV.y + huecoTV.alto / 2 - margenTexto, FONDO_MUEBLE / 2 + 0.02),
	];
	const vectorProyeccion = new THREE.Vector3();
	let callbackProyeccion = null;

	function calcularProyeccionHueco() {
		if (!callbackProyeccion) return;
		const ancho = contenedor.clientWidth, alto = contenedor.clientHeight;
		let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
		for (const esquina of esquinasHueco) {
			vectorProyeccion.copy(esquina).project(camara);
			const x = (vectorProyeccion.x * 0.5 + 0.5) * ancho;
			const y = (vectorProyeccion.y * -0.5 + 0.5) * alto;
			minX = Math.min(minX, x);
			maxX = Math.max(maxX, x);
			minY = Math.min(minY, y);
			maxY = Math.max(maxY, y);
		}
		callbackProyeccion({
			left: minX,
			top: minY,
			ancho: maxX - minX,
			alto: maxY - minY,
			centroX: (minX + maxX) / 2,
			centroY: (minY + maxY) / 2,
			anchoContenedor: ancho,
		});
	}

	/* ===== APLICAR ESTADO SEGUN EL SCROLL ===== */
	const colorCruda = new THREE.Color(COLOR_PLACA_CRUDA);
	const colorPintada = new THREE.Color(COLOR_PLACA_PINTADA);

	function aplicarEstado(estado) {
		// esqueleto: aristas del bloque final (misma forma exacta), se desvanece al llegar las placas
		esqueleto.visible = estado.esqueleto > 0 && estado.placas < 0.98;
		materialEsqueleto.opacity = Math.min(estado.esqueleto, 1 - estado.placas);

		// placas: el bloque macizo se "construye" de abajo arriba con un plano de recorte,
		// siempre es una unica pieza cerrada (nunca una cara abierta ni rendijas)
		solido.visible = estado.placas > 0;
		const alturaRevelada = THREE.MathUtils.lerp(-0.05, ALTO_MUEBLE + 0.05, estado.placas);
		planoRecorte.constant = alturaRevelada;

		const enConstruccion = estado.placas > 0.01 && estado.placas < 0.99;
		tapaConstruccion.visible = enConstruccion;
		tapaConstruccion.position.set(0, alturaRevelada, 0);

		const progresoPintura = estado.pintura;
		materialSolido.color.copy(colorCruda).lerp(colorPintada, progresoPintura);
		materialTapa.color.copy(materialSolido.color);

		ledsHueco.forEach((l) => (l.material.emissiveIntensity = estado.luces * 3.2));
		focosTecho.forEach((f) => {
			if (f.isPointLight) f.intensity = estado.luces * 2.2;
			else f.material.emissiveIntensity = estado.luces * 2;
		});
	}

	function actualizarDesdeScroll(estado, progresoGlobal) {
		Object.assign(estadoActual, estado);
		aplicarEstado(estadoActual);
		posObjetivo.lerpVectors(camPosInicio, camPosFin, progresoGlobal);
	}

	function actualizarParalaje(x, y) {
		paralaje.x = x;
		paralaje.y = y;
	}

	function registrarProyeccion(callback) {
		callbackProyeccion = callback;
	}

	let visible = true;
	function establecerVisible(v) {
		visible = v;
	}

	function alRedimensionar() {
		const ancho = contenedor.clientWidth;
		const alto = contenedor.clientHeight;
		camara.aspect = ancho / alto;
		camara.updateProjectionMatrix();
		renderizador.setSize(ancho, alto);
		composer?.setSize(ancho, alto);
	}

	/* ===== POSTPROCESADO (solo escritorio) ===== */
	let composer = null;
	if (!esMovil && !prefiereMenosMovimiento) {
		composer = new EffectComposer(renderizador);
		composer.addPass(new RenderPass(escena, camara));

		const saoPass = new SAOPass(escena, camara);
		saoPass.params.saoIntensity = 0.035;
		saoPass.params.saoScale = 4;
		saoPass.params.saoKernelRadius = 16;
		composer.addPass(saoPass);

		// umbral alto: solo la tira LED y los focos (muy por encima del blanco de paredes) hacen bloom
		const bloomPass = new UnrealBloomPass(new THREE.Vector2(contenedor.clientWidth, contenedor.clientHeight), 0.4, 0.3, 1.55);
		composer.addPass(bloomPass);
		composer.addPass(new OutputPass());
	}

	let reloj = 0;
	renderizador.setAnimationLoop(() => {
		if (!visible) return;
		reloj += 0.016;

		const factorParalaje = esMovil ? 0 : 0.3;
		const objetivoConParalaje = posObjetivo.clone();
		objetivoConParalaje.x += paralaje.x * factorParalaje;
		objetivoConParalaje.y -= paralaje.y * factorParalaje * 0.4;

		const amortiguacion = prefiereMenosMovimiento ? 1 : 0.05;
		camara.position.lerp(objetivoConParalaje, amortiguacion);
		miraActual.lerp(miraFija, amortiguacion);
		camara.lookAt(miraActual);

		if (!esMovil && !prefiereMenosMovimiento) {
			const posiciones = cortina.geometry.attributes.position;
			for (let i = 0; i < posiciones.count; i++) {
				const xBase = posicionesCortina[i * 3];
				const yBase = posicionesCortina[i * 3 + 1];
				posiciones.setZ(i, Math.sin(reloj * 0.6 + yBase * 1.5) * 0.04 * (xBase + 0.65));
			}
			posiciones.needsUpdate = true;

			if (particulas) {
				const pos = particulas.geometry.attributes.position;
				for (let i = 0; i < pos.count; i++) {
					pos.setY(i, pos.getY(i) + 0.0006);
					if (pos.getY(i) > 2.3) pos.setY(i, 0);
				}
				pos.needsUpdate = true;
			}
		}

		calcularProyeccionHueco();

		if (composer) composer.render();
		else renderizador.render(escena, camara);
	});

	if (prefiereMenosMovimiento) {
		actualizarDesdeScroll({ esqueleto: 1, placas: 1, pintura: 1, luces: 1 }, 1);
	}

	return { actualizarDesdeScroll, actualizarParalaje, alRedimensionar, establecerVisible, registrarProyeccion };
}
