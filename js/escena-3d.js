import * as THREE from "three";

const COLOR_PERFIL = 0x9aa0a6;
const COLOR_PLACA_CRUDA = 0xcfc9bf;
const COLOR_PLACA_PINTADA = 0xf2f0eb;
const COLOR_CINTA = 0xb8ab7e;
const COLOR_LED = 0xd6a814;

export function iniciarEscenaHero({ contenedor, prefiereMenosMovimiento, esMovil }) {
	const escena = new THREE.Scene();
	escena.background = new THREE.Color(0x2a2a2a);
	escena.fog = new THREE.FogExp2(0x2a2a2a, 0.045);

	const camara = new THREE.PerspectiveCamera(42, contenedor.clientWidth / contenedor.clientHeight, 0.1, 100);
	camara.position.set(0, 0.4, 7);

	const renderizador = new THREE.WebGLRenderer({ antialias: true, alpha: true });
	renderizador.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderizador.setSize(contenedor.clientWidth, contenedor.clientHeight);
	renderizador.shadowMap.enabled = !esMovil;
	contenedor.appendChild(renderizador.domElement);

	const grupoEscena = new THREE.Group();
	escena.add(grupoEscena);

	// ===== LUCES =====
	escena.add(new THREE.AmbientLight(0xffffff, 0.5));
	const luzPrincipal = new THREE.DirectionalLight(0xffffff, 1);
	luzPrincipal.position.set(3, 5, 4);
	luzPrincipal.castShadow = !esMovil;
	escena.add(luzPrincipal);

	// ===== ESQUELETO: PERFILES METALICOS =====
	const numMontantes = esMovil ? 3 : 5;
	const materialPerfil = new THREE.MeshStandardMaterial({ color: COLOR_PERFIL, roughness: 0.5, metalness: 0.6 });
	const montantes = [];
	const anchoHueco = 4.4;
	for (let i = 0; i < numMontantes; i++) {
		const montante = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3, 0.1), materialPerfil);
		montante.position.set(-anchoHueco / 2 + (anchoHueco / (numMontantes - 1)) * i, 0, 0.3);
		montante.scale.y = 0.001;
		montante.castShadow = !esMovil;
		grupoEscena.add(montante);
		montantes.push(montante);
	}
	const canales = [];
	[1.5, -1.5].forEach((y) => {
		const canal = new THREE.Mesh(new THREE.BoxGeometry(anchoHueco + 0.2, 0.1, 0.12), materialPerfil);
		canal.position.set(0, y, 0.3);
		canal.scale.x = 0.001;
		canal.castShadow = !esMovil;
		grupoEscena.add(canal);
		canales.push(canal);
	});

	// ===== PLACAS DE PLADUR =====
	const numPlacas = esMovil ? 2 : 4;
	const materialPlaca = new THREE.MeshStandardMaterial({ color: COLOR_PLACA_CRUDA, roughness: 0.85 });
	const placas = [];
	const anchoPlaca = anchoHueco / numPlacas;
	for (let i = 0; i < numPlacas; i++) {
		const placa = new THREE.Mesh(new THREE.BoxGeometry(anchoPlaca - 0.04, 2.9, 0.04), materialPlaca);
		const xDestino = -anchoHueco / 2 + anchoPlaca / 2 + anchoPlaca * i;
		placa.position.set(xDestino + (i % 2 === 0 ? -6 : 6), 0, 0.42);
		placa.userData.xDestino = xDestino;
		placa.castShadow = !esMovil;
		placa.receiveShadow = !esMovil;
		grupoEscena.add(placa);
		placas.push(placa);
	}

	// ===== JUNTAS DE CINTA =====
	const cintas = [];
	for (let i = 1; i < numPlacas; i++) {
		const x = -anchoHueco / 2 + anchoPlaca * i;
		const cinta = new THREE.Mesh(
			new THREE.BoxGeometry(0.14, 2.9, 0.01),
			new THREE.MeshStandardMaterial({ color: COLOR_CINTA, roughness: 0.9, transparent: true, opacity: 0 })
		);
		cinta.position.set(x, 0, 0.45);
		grupoEscena.add(cinta);
		cintas.push(cinta);
	}

	// ===== HABITACION TERMINADA (aparece al final) =====
	const grupoHabitacion = new THREE.Group();
	grupoHabitacion.visible = false;
	escena.add(grupoHabitacion);

	const materialSuelo = new THREE.MeshStandardMaterial({ color: 0x3a3733, roughness: 0.8 });
	const suelo = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), materialSuelo);
	suelo.rotation.x = -Math.PI / 2;
	suelo.position.y = -1.5;
	suelo.receiveShadow = !esMovil;
	grupoHabitacion.add(suelo);

	const materialTecho = new THREE.MeshStandardMaterial({ color: COLOR_PLACA_PINTADA, roughness: 0.7 });
	const techo = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), materialTecho);
	techo.rotation.x = Math.PI / 2;
	techo.position.y = 2.6;
	grupoHabitacion.add(techo);

	const focos = [];
	const materialFoco = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: COLOR_LED, emissiveIntensity: 0 });
	[-2, 0, 2].forEach((x) => {
		const foco = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 20), materialFoco);
		foco.position.set(x, 2.57, 0.5);
		grupoHabitacion.add(foco);
		focos.push(foco);

		const luzFoco = new THREE.PointLight(COLOR_LED, 0, 6);
		luzFoco.position.set(x, 2.4, 0.5);
		grupoHabitacion.add(luzFoco);
		focos.push(luzFoco);
	});

	// ===== APLICAR ESTADO SEGUN EL SCROLL =====
	function aplicarEstado(estado) {
		montantes.forEach((m, i) => {
			const inicio = i / montantes.length;
			const progreso = THREE.MathUtils.clamp((estado.esqueleto - inicio) * montantes.length * 1.4, 0, 1);
			m.scale.y = THREE.MathUtils.lerp(0.001, 1, progreso);
		});
		canales.forEach((c) => {
			c.scale.x = THREE.MathUtils.lerp(0.001, 1, estado.esqueleto);
		});

		cintas.forEach((c) => {
			c.material.opacity = THREE.MathUtils.clamp(estado.juntas * 3, 0, 1) * (1 - estado.pintura);
		});

		const colorPlaca = new THREE.Color(COLOR_PLACA_CRUDA).lerp(new THREE.Color(COLOR_PLACA_PINTADA), estado.pintura);
		materialPlaca.color.copy(colorPlaca);

		grupoEscena.visible = estado.retirada < 0.98;
		grupoHabitacion.visible = estado.retirada > 0.15;
		grupoHabitacion.scale.setScalar(THREE.MathUtils.lerp(0.9, 1, estado.retirada));
		grupoHabitacion.position.z = THREE.MathUtils.lerp(2, 0, estado.retirada);

		focos.forEach((f) => {
			if (f.isPointLight) f.intensity = estado.luces * 3.2;
			else f.material.emissiveIntensity = estado.luces * 2.2;
		});

		camara.position.z = THREE.MathUtils.lerp(7, 9.5, estado.retirada);
		camara.position.y = THREE.MathUtils.lerp(0.4, 0.8, estado.retirada);
	}

	// posicion inicial real de cada placa (fuera de pantalla)
	placas.forEach((p) => {
		p.userData.xInicial = p.position.x;
	});
	function moverPlacas(estado) {
		placas.forEach((p, i) => {
			const inicio = i / placas.length;
			const progreso = THREE.MathUtils.clamp((estado.placas - inicio) * placas.length * 1.4, 0, 1);
			p.position.x = THREE.MathUtils.lerp(p.userData.xInicial, p.userData.xDestino, progreso);
		});
	}

	let objetivoParalaje = { x: 0, y: 0 };
	function actualizarParalaje(x, y) {
		objetivoParalaje.x = x;
		objetivoParalaje.y = y;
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
	}

	const estadoActual = { esqueleto: 0, placas: 0, juntas: 0, pintura: 0, retirada: 0, luces: 0 };

	function actualizarDesdeScroll(nuevoEstado) {
		Object.assign(estadoActual, nuevoEstado);
		moverPlacas(estadoActual);
		aplicarEstado(estadoActual);
	}

	renderizador.setAnimationLoop(() => {
		if (!visible) return;
		grupoEscena.rotation.y += (objetivoParalaje.x * 0.15 - grupoEscena.rotation.y) * 0.04;
		grupoEscena.rotation.x += (objetivoParalaje.y * 0.1 - grupoEscena.rotation.x) * 0.04;
		grupoHabitacion.rotation.y = grupoEscena.rotation.y;
		grupoHabitacion.rotation.x = grupoEscena.rotation.x;
		renderizador.render(escena, camara);
	});

	if (prefiereMenosMovimiento) {
		actualizarDesdeScroll({ esqueleto: 1, placas: 1, juntas: 0, pintura: 1, retirada: 1, luces: 1 });
	}

	return { actualizarDesdeScroll, actualizarParalaje, alRedimensionar, establecerVisible };
}
