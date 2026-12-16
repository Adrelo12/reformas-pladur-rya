import { prefiereMenosMovimiento } from "./config.js";

/* ===== REVELADO GENÉRICO (fade + subida) ===== */
function iniciarRevelados() {
	gsap.utils.toArray("[data-revelar]").forEach((elemento) => {
		gsap.to(elemento, {
			opacity: 1,
			y: 0,
			duration: 0.8,
			ease: "power3.out",
			scrollTrigger: { trigger: elemento, start: "top 80%", toggleActions: "play none none reverse" },
		});
	});
}

/* ===== ANTES / DESPUÉS: DESLIZADOR ARRASTRABLE (uno por cada .comparador) ===== */
function iniciarComparador() {
	gsap.utils.toArray("[data-comparador]").forEach((comparador) => {
		const antes = comparador.querySelector(".comparador-antes");
		const manija = comparador.querySelector(".comparador-manija");
		let arrastrando = false;
		let porcentajeActual = 50;

		manija.setAttribute("role", "slider");
		manija.setAttribute("tabindex", "0");
		manija.setAttribute("aria-label", "Comparar estructura y pladur montado");
		manija.setAttribute("aria-valuemin", "0");
		manija.setAttribute("aria-valuemax", "100");

		function aplicarPorcentaje(porcentaje) {
			porcentajeActual = Math.min(100, Math.max(0, porcentaje));
			antes.style.clipPath = `inset(0 ${100 - porcentajeActual}% 0 0)`;
			manija.style.left = `${porcentajeActual}%`;
			manija.setAttribute("aria-valuenow", Math.round(porcentajeActual));
		}

		function moverA(xCliente) {
			const caja = comparador.getBoundingClientRect();
			aplicarPorcentaje(((xCliente - caja.left) / caja.width) * 100);
		}

		manija.addEventListener("keydown", (evento) => {
			if (evento.key === "ArrowLeft") aplicarPorcentaje(porcentajeActual - 5);
			else if (evento.key === "ArrowRight") aplicarPorcentaje(porcentajeActual + 5);
			else return;
			evento.preventDefault();
		});

		comparador.addEventListener("pointerdown", (evento) => {
			arrastrando = true;
			comparador.setPointerCapture(evento.pointerId);
			moverA(evento.clientX);
		});
		comparador.addEventListener("pointermove", (evento) => {
			if (arrastrando) moverA(evento.clientX);
		});
		["pointerup", "pointercancel"].forEach((tipo) => comparador.addEventListener(tipo, () => (arrastrando = false)));
	});
}

/* ===== GALERÍA: UN CARRUSEL POR TIPO DE OBRA, CON LIGHTBOX Y NAVEGACION ===== */
function iniciarLightboxGaleria() {
	const lightbox = document.querySelector("[data-lightbox]");
	if (!lightbox) return null;
	const contenido = lightbox.querySelector(".lightbox-contenido");
	const cerrar = lightbox.querySelector("[data-lightbox-cerrar]");
	const botonPrev = lightbox.querySelector("[data-lightbox-prev]");
	const botonNext = lightbox.querySelector("[data-lightbox-next]");

	let fotosAbiertas = [];
	let indiceAbierto = 0;

	function mostrarFoto(indice) {
		indiceAbierto = (indice + fotosAbiertas.length) % fotosAbiertas.length;
		const { grande, alt } = fotosAbiertas[indiceAbierto];
		contenido.innerHTML = `<img src="${grande}" alt="${alt}"><p class="lightbox-pie">${alt}</p>`;
	}

	botonPrev.addEventListener("click", () => mostrarFoto(indiceAbierto - 1));
	botonNext.addEventListener("click", () => mostrarFoto(indiceAbierto + 1));
	cerrar.addEventListener("click", () => (lightbox.hidden = true));
	lightbox.addEventListener("click", (evento) => {
		if (evento.target === lightbox) lightbox.hidden = true;
	});
	document.addEventListener("keydown", (evento) => {
		if (lightbox.hidden) return;
		if (evento.key === "Escape") lightbox.hidden = true;
		else if (evento.key === "ArrowLeft") mostrarFoto(indiceAbierto - 1);
		else if (evento.key === "ArrowRight") mostrarFoto(indiceAbierto + 1);
	});

	return function abrir(fotos, indice) {
		fotosAbiertas = fotos;
		mostrarFoto(indice);
		lightbox.hidden = false;
	};
}

function iniciarCarrusel(grupo, abrirLightbox) {
	const pista = grupo.querySelector("[data-carrusel-pista]");
	const items = gsap.utils.toArray(".carrusel-item", grupo);
	const puntosContenedor = grupo.querySelector("[data-carrusel-puntos]");
	if (!pista || !items.length) return;

	const fotos = items.map((item) => ({ grande: item.dataset.grande, alt: item.querySelector("img").alt }));

	items.forEach((item, indice) => {
		item.addEventListener("click", () => {
			if (pista.dataset.arrastrado === "1") return; // evita abrir el lightbox tras arrastrar
			abrirLightbox?.(fotos, indice);
		});
	});

	// puntos indicadores
	const puntos = items.map((_, indice) => {
		const punto = document.createElement("button");
		punto.type = "button";
		punto.className = "carrusel-punto";
		punto.setAttribute("aria-label", `Ir a la foto ${indice + 1}`);
		punto.addEventListener("click", () => items[indice].scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" }));
		puntosContenedor.appendChild(punto);
		return punto;
	});

	function actualizarPuntoActivo() {
		let masCercano = 0;
		let distanciaMinima = Infinity;
		items.forEach((item, indice) => {
			const distancia = Math.abs(item.offsetLeft - pista.scrollLeft);
			if (distancia < distanciaMinima) {
				distanciaMinima = distancia;
				masCercano = indice;
			}
		});
		puntos.forEach((punto, indice) => punto.classList.toggle("carrusel-punto-activo", indice === masCercano));
	}
	let temporizadorPunto = null;
	pista.addEventListener("scroll", () => {
		clearTimeout(temporizadorPunto);
		temporizadorPunto = setTimeout(actualizarPuntoActivo, 100);
	});
	actualizarPuntoActivo();

	// flechas: avanzan/retroceden el ancho de una foto
	function desplazar(direccion) {
		const anchoItem = items[0].getBoundingClientRect().width + 20;
		pista.scrollBy({ left: anchoItem * direccion, behavior: "smooth" });
	}
	grupo.querySelector(".carrusel-flecha-prev")?.addEventListener("click", () => desplazar(-1));
	grupo.querySelector(".carrusel-flecha-next")?.addEventListener("click", () => desplazar(1));

	// arrastre con el raton (en tactil el scroll nativo con scroll-snap ya funciona).
	// Ojo: setPointerCapture tambien redirige el "click" posterior al elemento que
	// captura el puntero. Si se captura en todo pointerdown, un simple clic (sin
	// mover el raton) nunca llega al boton de la foto. Por eso solo se captura una
	// vez superado un umbral de movimiento: un clic real nunca llega a capturar.
	const UMBRAL_ARRASTRE = 5;
	let activo = false;
	let arrastrando = false;
	let inicioX = 0;
	let scrollInicial = 0;
	pista.addEventListener("pointerdown", (evento) => {
		if (evento.pointerType === "touch") return;
		activo = true;
		arrastrando = false;
		inicioX = evento.clientX;
		scrollInicial = pista.scrollLeft;
	});
	pista.addEventListener("pointermove", (evento) => {
		if (!activo) return;
		const delta = evento.clientX - inicioX;
		if (!arrastrando) {
			if (Math.abs(delta) < UMBRAL_ARRASTRE) return;
			arrastrando = true;
			pista.setPointerCapture(evento.pointerId);
			pista.classList.add("carrusel-arrastrando");
		}
		pista.scrollLeft = scrollInicial - delta;
	});
	["pointerup", "pointercancel"].forEach((tipo) =>
		pista.addEventListener(tipo, (evento) => {
			if (!activo) return;
			activo = false;
			pista.dataset.arrastrado = arrastrando ? "1" : "0";
			if (arrastrando) {
				arrastrando = false;
				pista.classList.remove("carrusel-arrastrando");
				pista.releasePointerCapture(evento.pointerId);
			}
		})
	);
}

function iniciarGaleria() {
	const grupos = gsap.utils.toArray("[data-carrusel]");
	if (!grupos.length) return;
	const abrirLightbox = iniciarLightboxGaleria();
	grupos.forEach((grupo) => iniciarCarrusel(grupo, abrirLightbox));
}

/* ===== CIFRAS: CONTADOR (SOLO SI HAY UN NÚMERO REAL) ===== */
function iniciarCifras() {
	gsap.utils.toArray(".cifra-numero").forEach((elemento) => {
		const objetivo = parseFloat(elemento.dataset.cifraObjetivo);
		const animarEntrada = () =>
			gsap.to(elemento, { opacity: 1, duration: 0.6, ease: "power2.out" });

		if (Number.isNaN(objetivo)) {
			ScrollTrigger.create({
				trigger: elemento,
				start: "top 85%",
				onEnter: animarEntrada,
				onEnterBack: animarEntrada,
			});
			return;
		}

		const contador = { valor: 0 };
		ScrollTrigger.create({
			trigger: elemento,
			start: "top 85%",
			once: true,
			onEnter: () => {
				gsap.to(elemento, { opacity: 1, duration: 0.3 });
				gsap.to(contador, {
					valor: objetivo,
					duration: 1.6,
					ease: "power2.out",
					onUpdate: () => (elemento.textContent = Math.round(contador.valor)),
				});
			},
		});
	});
}

/* ===== ZONA: SKYLINE Y MAPA DE LA PROVINCIA QUE SE DIBUJAN CON EL SCROLL ===== */
function iniciarTrazoAnimado(selector, final) {
	const trazo = document.querySelector(selector);
	if (!trazo) return;

	const longitud = trazo.getTotalLength();
	trazo.style.strokeDasharray = longitud;
	trazo.style.strokeDashoffset = prefiereMenosMovimiento ? 0 : longitud;

	if (!prefiereMenosMovimiento) {
		gsap.to(trazo, {
			strokeDashoffset: 0,
			ease: "none",
			scrollTrigger: { trigger: ".seccion-zona", start: "top 85%", end: final, scrub: 1 },
		});
	}
}

function iniciarZona() {
	iniciarTrazoAnimado(".zona-skyline-trazo", "top 20%");
	iniciarTrazoAnimado(".zona-mapa-forma", "top -20%");
}

export function iniciarSeccionesFase3() {
	iniciarRevelados();
	iniciarComparador();
	iniciarGaleria();
	iniciarCifras();
	iniciarZona();
}
