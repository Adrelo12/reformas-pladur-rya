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

/* ===== GALERÍA: PARALLAX, MÁSCARA Y LIGHTBOX ===== */
function iniciarGaleria() {
	const items = gsap.utils.toArray(".galeria-item");
	if (!items.length) return;

	items.forEach((item) => {
		gsap.to(item, {
			clipPath: "inset(0% 0 0 0)",
			duration: 0.9,
			ease: "power3.out",
			scrollTrigger: { trigger: item, start: "top 90%", toggleActions: "play none none reverse" },
		});

		if (!prefiereMenosMovimiento) {
			const velocidad = parseFloat(item.dataset.velocidad || "0.15");
			gsap.to(item, {
				y: () => -window.innerHeight * velocidad,
				ease: "none",
				scrollTrigger: { trigger: item, start: "top bottom", end: "bottom top", scrub: 1 },
			});
		}
	});

	const lightbox = document.querySelector("[data-lightbox]");
	const contenido = lightbox?.querySelector(".lightbox-contenido");
	const cerrar = lightbox?.querySelector("[data-lightbox-cerrar]");

	items.forEach((item) => {
		item.addEventListener("click", () => {
			const img = item.querySelector("img");
			contenido.innerHTML = `<img src="${item.dataset.grande || img.currentSrc}" alt="${img.alt}"><p class="lightbox-pie">${img.alt}</p>`;
			lightbox.hidden = false;
		});
	});
	cerrar?.addEventListener("click", () => (lightbox.hidden = true));
	lightbox?.addEventListener("click", (evento) => {
		if (evento.target === lightbox) lightbox.hidden = true;
	});
	document.addEventListener("keydown", (evento) => {
		if (evento.key === "Escape" && lightbox && !lightbox.hidden) lightbox.hidden = true;
	});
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

/* ===== ZONA: SKYLINE DE SEVILLA QUE SE DIBUJA ===== */
function iniciarZona() {
	const trazo = document.querySelector(".zona-skyline-trazo");
	if (!trazo) return;

	const longitud = trazo.getTotalLength();
	trazo.style.strokeDasharray = longitud;
	trazo.style.strokeDashoffset = prefiereMenosMovimiento ? 0 : longitud;

	if (!prefiereMenosMovimiento) {
		gsap.to(trazo, {
			strokeDashoffset: 0,
			ease: "none",
			scrollTrigger: { trigger: ".seccion-zona", start: "top 85%", end: "top 20%", scrub: 1 },
		});
	}
}

export function iniciarSeccionesFase3() {
	iniciarRevelados();
	iniciarComparador();
	iniciarGaleria();
	iniciarCifras();
	iniciarZona();
}
