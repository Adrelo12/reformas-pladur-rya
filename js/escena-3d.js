import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SAOPass } from "three/addons/postprocessing/SAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const COLOR_GALVANIZADO = 0xc9cdd1;
const COLOR_PLACA_CRUDA = 0xd8d2c4;
const COLOR_PLACA_PINTADA = 0xf2f0eb;
const COLOR_CINTA = 0xf5f3ee;
const COLOR_LED = 0xd6a814;
const COLOR_SUELO = 0x44403a;

const ANCHO_PARED = 4.8;
const ALTURA_PARED = 2.9;
const PROFUNDIDAD_SALA = 4.4;
const Z_PARED = -1.8;
const X_IZQ = -2.6;
const X_DER = 2.6;
const Z_FRENTE = Z_PARED + PROFUNDIDAD_SALA;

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
	gradienteV.addColorStop(0, "rgba(255,230,180,0.35)");
	gradienteV.addColorStop(1, "rgba(255,230,180,0)");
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

/* ===== GEOMETRÍAS ===== */
function perfilC(ancho, alto, grosor) {
	const forma = new THREE.Shape();
	forma.moveTo(0, alto);
	forma.lineTo(0, 0);
	forma.lineTo(ancho, 0);
	forma.lineTo(ancho, alto);
	forma.lineTo(ancho - grosor, alto);
	forma.lineTo(ancho - grosor, grosor);
	forma.lineTo(grosor, grosor);
	forma.lineTo(grosor, alto);
	forma.closePath();
	return forma;
}

function crearGeometriaPerfil(ancho, alturaPerfil, grosor, longitud) {
	// perfil extruido a lo largo del eje Z local, desde Z=0 (para poder "crecer" con scale.z
	// desde un extremo fijo); el mesh que lo use decide su orientacion final con .rotation
	const geometria = new THREE.ExtrudeGeometry(perfilC(ancho, alturaPerfil, grosor), {
		depth: longitud,
		bevelEnabled: false,
		curveSegments: 1,
	});
	geometria.translate(-ancho / 2, 0, 0);
	return geometria;
}

function crearGeometriaPlaca(ancho, grosor, altura) {
	const mitad = grosor / 2;
	const bisel = 0.03;
	const forma = new THREE.Shape();
	forma.moveTo(0, 0);
	forma.lineTo(bisel, mitad);
	forma.lineTo(ancho - bisel, mitad);
	forma.lineTo(ancho, 0);
	forma.lineTo(ancho - bisel, -mitad);
	forma.lineTo(bisel, -mitad);
	forma.closePath();
	const geometria = new THREE.ExtrudeGeometry(forma, { depth: altura, bevelEnabled: false, curveSegments: 1 });
	geometria.rotateX(-Math.PI / 2);
	geometria.translate(-ancho / 2, 0, 0);
	return geometria;
}

export function iniciarEscenaHero({ contenedor, prefiereMenosMovimiento, esMovil }) {
	const escena = new THREE.Scene();
	escena.background = new THREE.Color(0x1c1c1c);
	escena.fog = new THREE.Fog(0x1c1c1c, 7, 16);

	const camara = new THREE.PerspectiveCamera(esMovil ? 50 : 40, contenedor.clientWidth / contenedor.clientHeight, 0.1, 100);

	const renderizador = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
	renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderizador.setSize(contenedor.clientWidth, contenedor.clientHeight);
	renderizador.shadowMap.enabled = !esMovil;
	renderizador.shadowMap.type = THREE.PCFSoftShadowMap;
	renderizador.toneMapping = THREE.ACESFilmicToneMapping;
	renderizador.toneMappingExposure = 0.95;
	renderizador.outputColorSpace = THREE.SRGBColorSpace;
	contenedor.appendChild(renderizador.domElement);

	const pmremGenerator = new THREE.PMREMGenerator(renderizador);
	const entorno = new RoomEnvironment();
	escena.environment = pmremGenerator.fromScene(entorno, 0.04).texture;
	escena.environmentIntensity = 0.5;
	entorno.dispose();
	pmremGenerator.dispose();

	/* ===== LUCES ===== */
	escena.add(new THREE.AmbientLight(0xffffff, 0.2));

	const luzVentana = new THREE.DirectionalLight(0xffd9a0, esMovil ? 0.9 : 1.15);
	luzVentana.position.set(5, 3.4, 2.2);
	luzVentana.target.position.set(-0.4, 1.2, -1);
	luzVentana.castShadow = !esMovil;
	if (!esMovil) {
		luzVentana.shadow.mapSize.set(1024, 1024);
		luzVentana.shadow.camera.left = -5;
		luzVentana.shadow.camera.right = 5;
		luzVentana.shadow.camera.top = 5;
		luzVentana.shadow.camera.bottom = -5;
		luzVentana.shadow.bias = -0.0015;
	}
	escena.add(luzVentana, luzVentana.target);

	const luzRelleno = new THREE.DirectionalLight(0xaec4ff, 0.5);
	luzRelleno.position.set(-4, 2, 3);
	escena.add(luzRelleno);

	/* ===== HAZ DE LUZ (aproximacion barata de rayos de luz) ===== */
	let haz = null;
	if (!esMovil && !prefiereMenosMovimiento) {
		const materialHaz = new THREE.MeshBasicMaterial({
			map: crearTexturaHaz(),
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide,
		});
		haz = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 6), materialHaz);
		haz.position.set(2.4, 2.4, 0.4);
		haz.rotation.set(0, -0.5, -0.95);
		escena.add(haz);
	}

	/* ===== HABITACION: SUELO, PARED LATERAL, TECHO ===== */
	const grupoSala = new THREE.Group();
	escena.add(grupoSala);

	const texturaSuelo = crearTexturaRuido({ base: "#3c3832", variacion: 24, fibras: false });
	texturaSuelo.repeat.set(4, 4);
	const suelo = new THREE.Mesh(
		new THREE.PlaneGeometry(X_DER - X_IZQ, PROFUNDIDAD_SALA),
		new THREE.MeshStandardMaterial({ color: COLOR_SUELO, map: texturaSuelo, roughness: 0.85, metalness: 0.05 })
	);
	suelo.rotation.x = -Math.PI / 2;
	suelo.position.set((X_IZQ + X_DER) / 2, 0, Z_PARED + PROFUNDIDAD_SALA / 2);
	suelo.receiveShadow = !esMovil;
	grupoSala.add(suelo);

	const materialParedLateral = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.92 });
	const paredLateral = new THREE.Mesh(new THREE.PlaneGeometry(PROFUNDIDAD_SALA, ALTURA_PARED), materialParedLateral);
	paredLateral.rotation.y = Math.PI / 2;
	paredLateral.position.set(X_IZQ, ALTURA_PARED / 2, Z_PARED + PROFUNDIDAD_SALA / 2);
	paredLateral.receiveShadow = !esMovil;
	grupoSala.add(paredLateral);

	const techo = new THREE.Mesh(
		new THREE.PlaneGeometry(X_DER - X_IZQ, PROFUNDIDAD_SALA),
		new THREE.MeshStandardMaterial({ color: COLOR_PLACA_PINTADA, roughness: 0.85 })
	);
	techo.rotation.x = Math.PI / 2;
	techo.position.set((X_IZQ + X_DER) / 2, ALTURA_PARED, Z_PARED + PROFUNDIDAD_SALA / 2);
	grupoSala.add(techo);

	// foseado perimetral con tira LED dorada
	const materialLed = new THREE.MeshStandardMaterial({ color: 0x3a2f12, emissive: COLOR_LED, emissiveIntensity: 0 });
	const focosLed = [];
	const yCove = ALTURA_PARED - 0.12;
	[
		{ pos: [(X_IZQ + X_DER) / 2, yCove, Z_PARED + 0.05], escala: [X_DER - X_IZQ - 0.3, 0.03, 0.03] },
		{ pos: [(X_IZQ + X_DER) / 2, yCove, Z_FRENTE - 0.05], escala: [X_DER - X_IZQ - 0.3, 0.03, 0.03] },
		{ pos: [X_IZQ + 0.05, yCove, Z_PARED + PROFUNDIDAD_SALA / 2], escala: [0.03, 0.03, PROFUNDIDAD_SALA - 0.3] },
	].forEach(({ pos, escala }) => {
		const tira = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), materialLed);
		tira.scale.set(...escala);
		tira.position.set(...pos);
		grupoSala.add(tira);
		focosLed.push(tira);
	});

	// focos empotrados
	const materialFoco = new THREE.MeshStandardMaterial({ color: 0x151515, emissive: COLOR_LED, emissiveIntensity: 0 });
	const focosEmpotrados = [];
	[-1.4, 0.2, 1.8].forEach((x) => {
		const foco = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 20), materialFoco);
		foco.position.set(x, ALTURA_PARED - 0.02, Z_PARED + 1.6);
		grupoSala.add(foco);
		focosEmpotrados.push(foco);

		const luzFoco = new THREE.PointLight(COLOR_LED, 0, 5, 2);
		luzFoco.position.set(x, ALTURA_PARED - 0.3, Z_PARED + 1.6);
		grupoSala.add(luzFoco);
		focosEmpotrados.push(luzFoco);
	});
	grupoSala.visible = false;

	/* ===== ESQUELETO: PERFILES METALICOS EN C/U ===== */
	const grupoObra = new THREE.Group();
	escena.add(grupoObra);

	const numMontantes = esMovil ? 5 : 9;
	const pasoMontante = ANCHO_PARED / (numMontantes - 1);
	const materialPerfil = new THREE.MeshStandardMaterial({ color: COLOR_GALVANIZADO, roughness: 0.42, metalness: 0.85 });

	const geometriaMontante = crearGeometriaPerfil(0.07, 0.045, 0.012, ALTURA_PARED);
	const montantes = [];
	for (let i = 0; i < numMontantes; i++) {
		const montante = new THREE.Mesh(geometriaMontante, materialPerfil);
		montante.rotation.x = -Math.PI / 2;
		montante.position.set(-ANCHO_PARED / 2 + pasoMontante * i, 0, Z_PARED);
		montante.scale.z = 0.001;
		montante.castShadow = !esMovil;
		montante.receiveShadow = !esMovil;
		grupoObra.add(montante);
		montantes.push(montante);
	}

	const geometriaCanal = crearGeometriaPerfil(0.07, 0.045, 0.012, ANCHO_PARED + 0.1);
	const canales = [0, ALTURA_PARED - 0.045].map((y) => {
		const canal = new THREE.Mesh(geometriaCanal, materialPerfil);
		canal.rotation.y = Math.PI / 2;
		canal.position.set(-ANCHO_PARED / 2 - 0.05, y, Z_PARED);
		canal.scale.z = 0.001;
		canal.castShadow = !esMovil;
		grupoObra.add(canal);
		return canal;
	});

	/* ===== PLACAS DE PLADUR ===== */
	const numPlacas = esMovil ? 2 : 4;
	const anchoPlaca = ANCHO_PARED / numPlacas;
	const texturaPapel = crearTexturaRuido({ base: "#e7e2d4", variacion: 16, fibras: true });
	texturaPapel.repeat.set(1, 3);

	const geometriaPlaca = crearGeometriaPlaca(anchoPlaca - 0.01, 0.015, ALTURA_PARED);
	const placas = [];
	for (let i = 0; i < numPlacas; i++) {
		const materialPlaca = new THREE.MeshStandardMaterial({ color: COLOR_PLACA_CRUDA, map: texturaPapel, roughness: 0.92 });
		const placa = new THREE.Mesh(geometriaPlaca, materialPlaca);
		const xDestino = -ANCHO_PARED / 2 + anchoPlaca * i + anchoPlaca / 2;
		placa.position.set(xDestino + (i % 2 === 0 ? -7 : 7), 0, Z_PARED + 0.045);
		placa.userData.xInicial = placa.position.x;
		placa.userData.xDestino = xDestino;
		placa.castShadow = !esMovil;
		placa.receiveShadow = !esMovil;
		grupoObra.add(placa);
		placas.push(placa);

		// tornillos: dos columnas por placa, varias alturas
		const materialTornillo = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.7 });
		const tornillos = [];
		const alturasTornillo = [0.3, 0.9, 1.5, 2.1, 2.6];
		[anchoPlaca * 0.22, anchoPlaca * 0.78].forEach((offsetX) => {
			alturasTornillo.forEach((y) => {
				const tornillo = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 8), materialTornillo);
				tornillo.rotation.x = Math.PI / 2;
				tornillo.position.set(-anchoPlaca / 2 + offsetX, y, 0.012);
				tornillo.scale.setScalar(0.001);
				placa.add(tornillo);
				tornillos.push(tornillo);
			});
		});
		placa.userData.tornillos = tornillos;
	}

	/* ===== JUNTAS DE CINTA ===== */
	const cintas = [];
	for (let i = 1; i < numPlacas; i++) {
		const x = -ANCHO_PARED / 2 + anchoPlaca * i;
		const cinta = new THREE.Mesh(
			new THREE.BoxGeometry(0.1, ALTURA_PARED - 0.05, 0.004),
			new THREE.MeshStandardMaterial({ color: COLOR_CINTA, roughness: 0.95, transparent: true, opacity: 0 })
		);
		cinta.position.set(x, ALTURA_PARED / 2, Z_PARED + 0.053);
		grupoObra.add(cinta);
		cintas.push(cinta);
	}

	/* ===== POLVO EN SUSPENSION ===== */
	let particulas = null;
	if (!esMovil && !prefiereMenosMovimiento) {
		const numParticulas = 80;
		const posiciones = new Float32Array(numParticulas * 3);
		for (let i = 0; i < numParticulas; i++) {
			posiciones[i * 3] = Math.random() * 4 - 1;
			posiciones[i * 3 + 1] = Math.random() * 2.6;
			posiciones[i * 3 + 2] = Math.random() * 3 + Z_PARED;
		}
		const geometriaParticulas = new THREE.BufferGeometry();
		geometriaParticulas.setAttribute("position", new THREE.BufferAttribute(posiciones, 3));
		particulas = new THREE.Points(
			geometriaParticulas,
			new THREE.PointsMaterial({
				size: 0.02,
				map: crearTexturaParticula(),
				transparent: true,
				opacity: 0.5,
				depthWrite: false,
				blending: THREE.AdditiveBlending,
			})
		);
		escena.add(particulas);
	}

	/* ===== POSTPROCESADO (solo escritorio) ===== */
	let composer = null;
	if (!esMovil && !prefiereMenosMovimiento) {
		composer = new EffectComposer(renderizador);
		composer.addPass(new RenderPass(escena, camara));

		const saoPass = new SAOPass(escena, camara);
		saoPass.params.saoIntensity = 0.015;
		saoPass.params.saoScale = 4;
		saoPass.params.saoKernelRadius = 24;
		composer.addPass(saoPass);

		const bloomPass = new UnrealBloomPass(
			new THREE.Vector2(contenedor.clientWidth, contenedor.clientHeight),
			0.45,
			0.4,
			1.1
		);
		composer.addPass(bloomPass);
		composer.addPass(new OutputPass());
	}

	/* ===== CAMARA CINEMATICA ===== */
	const camPosInicio = esMovil ? new THREE.Vector3(0.3, 1.5, 3.6) : new THREE.Vector3(2.9, 1.55, 3.3);
	const camPosFin = esMovil ? new THREE.Vector3(0.1, 1.9, 5.4) : new THREE.Vector3(4.3, 2.15, 5.1);
	const camObjInicio = esMovil ? new THREE.Vector3(0, 1.3, Z_PARED) : new THREE.Vector3(-0.4, 1.35, -1.5);
	const camObjFin = esMovil ? new THREE.Vector3(0, 1.3, Z_PARED) : new THREE.Vector3(-0.1, 1.2, -1.7);

	const posObjetivo = camPosInicio.clone();
	const miraObjetivo = camObjInicio.clone();
	camara.position.copy(posObjetivo);

	let paralaje = { x: 0, y: 0 };

	function aplicarEstado(estado) {
		montantes.forEach((m, i) => {
			const inicio = i / montantes.length;
			const progreso = THREE.MathUtils.clamp((estado.esqueleto - inicio) * montantes.length * 1.4, 0, 1);
			m.scale.z = THREE.MathUtils.lerp(0.001, 1, progreso);
		});
		canales.forEach((c) => (c.scale.z = THREE.MathUtils.lerp(0.001, 1, estado.esqueleto)));

		placas.forEach((p, i) => {
			const inicio = i / placas.length;
			const progreso = THREE.MathUtils.clamp((estado.placas - inicio) * placas.length * 1.4, 0, 1);
			p.position.x = THREE.MathUtils.lerp(p.userData.xInicial, p.userData.xDestino, progreso);

			const progresoTornillos = THREE.MathUtils.clamp((progreso - 0.7) / 0.3, 0, 1);
			p.userData.tornillos.forEach((t, ti) => {
				const d = THREE.MathUtils.clamp((progresoTornillos - ti * 0.08) * 6, 0, 1);
				t.scale.setScalar(THREE.MathUtils.lerp(0.001, 1, d));
			});
		});

		cintas.forEach((c) => {
			c.material.opacity = THREE.MathUtils.clamp(estado.juntas * 3, 0, 1) * (1 - estado.pintura);
		});

		placas.forEach((placa, i) => {
			const inicio = i / placas.length;
			const progresoPintura = THREE.MathUtils.clamp((estado.pintura - inicio * 0.6) * 2.4, 0, 1);
			const color = new THREE.Color(COLOR_PLACA_CRUDA).lerp(new THREE.Color(COLOR_PLACA_PINTADA), progresoPintura);
			placa.material.color.copy(color);
			placa.material.map = progresoPintura > 0.6 ? null : texturaPapel;
			placa.material.needsUpdate = true;

			placa.userData.tornillos.forEach((t) => {
				t.visible = progresoPintura < 0.5;
			});
		});

		grupoObra.visible = estado.retirada < 0.98;
		grupoSala.visible = estado.retirada > 0.1;

		focosLed.forEach((f) => (f.material.emissiveIntensity = estado.luces * 2.6));
		focosEmpotrados.forEach((f) => {
			if (f.isPointLight) f.intensity = estado.luces * 2.4;
			else f.material.emissiveIntensity = estado.luces * 2.2;
		});

		if (particulas) particulas.material.opacity = 0.5 * (1 - estado.retirada * 0.7);
		if (haz) haz.material.opacity = 0.5 * (1 - estado.retirada * 0.5);
	}

	function actualizarDesdeScroll(estado, progresoGlobal) {
		aplicarEstado(estado);
		posObjetivo.lerpVectors(camPosInicio, camPosFin, progresoGlobal);
		miraObjetivo.lerpVectors(camObjInicio, camObjFin, progresoGlobal);
	}

	function actualizarParalaje(x, y) {
		paralaje.x = x;
		paralaje.y = y;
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

	const miraActual = miraObjetivo.clone();
	renderizador.setAnimationLoop(() => {
		if (!visible) return;

		const factorParalaje = esMovil ? 0 : 0.35;
		const objetivoConParalaje = posObjetivo.clone();
		objetivoConParalaje.x += paralaje.x * factorParalaje;
		objetivoConParalaje.y -= paralaje.y * factorParalaje * 0.5;

		camara.position.lerp(objetivoConParalaje, prefiereMenosMovimiento ? 1 : 0.055);
		miraActual.lerp(miraObjetivo, prefiereMenosMovimiento ? 1 : 0.055);
		camara.lookAt(miraActual);

		if (particulas) {
			const posiciones = particulas.geometry.attributes.position;
			for (let i = 0; i < posiciones.count; i++) {
				posiciones.setY(i, posiciones.getY(i) + 0.0008);
				if (posiciones.getY(i) > 2.7) posiciones.setY(i, 0);
			}
			posiciones.needsUpdate = true;
		}

		if (composer) composer.render();
		else renderizador.render(escena, camara);
	});

	if (prefiereMenosMovimiento) {
		actualizarDesdeScroll({ esqueleto: 1, placas: 1, juntas: 0, pintura: 1, retirada: 1, luces: 1 }, 1);
	}

	return { actualizarDesdeScroll, actualizarParalaje, alRedimensionar, establecerVisible };
}
