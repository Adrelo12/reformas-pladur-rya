import { prefiereMenosMovimiento, esTactil } from "./config.js";

/* ===== MARQUESINA: velocidad y sentido segun el scroll ===== */
function iniciarMarquesina() {
	const pista = document.querySelector(".marquesina-pista");
	if (!pista) return;

	const anchoGrupo = pista.children[0].getBoundingClientRect().width;
	let posicion = 0;
	const velocidadBase = -40; // px/s, deriva constante hacia la izquierda

	if (prefiereMenosMovimiento) {
		pista.style.transform = "translateX(0)";
		return;
	}

	let velocidadScroll = 0;
	ScrollTrigger.create({
		trigger: ".seccion-marquesina",
		start: "top bottom",
		end: "bottom top",
		onUpdate(self) {
			velocidadScroll = self.getVelocity() / 300;
		},
		onLeave: () => (velocidadScroll = 0),
		onLeaveBack: () => (velocidadScroll = 0),
	});

	gsap.ticker.add((_, deltaMs) => {
		const dt = deltaMs / 1000;
		posicion += (velocidadBase - velocidadScroll) * dt;
		if (posicion <= -anchoGrupo) posicion += anchoGrupo;
		if (posicion > 0) posicion -= anchoGrupo;
		pista.style.transform = `translateX(${posicion}px)`;
	});
}

/* ===== SERVICIOS: SCROLL HORIZONTAL CON TILT 3D E ICONOS QUE SE DIBUJAN ===== */
function iniciarServiciosHorizontal() {
	const seccion = document.querySelector(".seccion-servicios");
	const pista = document.querySelector(".servicios-pista");
	if (!seccion || !pista) return;

	const tarjetas = gsap.utils.toArray(".tarjeta-servicio");

	tarjetas.forEach((tarjeta) => {
		tarjeta.querySelectorAll("path, rect, line").forEach((trazo) => {
			const longitud = trazo.getTotalLength();
			trazo.style.strokeDasharray = longitud;
			trazo.style.strokeDashoffset = longitud;
		});
	});

	if (prefiereMenosMovimiento) {
		tarjetas.forEach((tarjeta) => {
			gsap.to(tarjeta.querySelectorAll("path, rect, line"), { strokeDashoffset: 0, duration: 0.01 });
		});
		return;
	}

	ScrollTrigger.saveStyles([pista, ...tarjetas]);

	// gsap.matchMedia(): en escritorio es un carrusel horizontal fijado; en movil
	// (o al girar una tablet y cruzar el breakpoint) pasa a columna vertical normal,
	// sin pin ni tilt 3D. El breakpoint coincide con css/estilos.css (900px).
	ScrollTrigger.matchMedia({
		"(min-width: 901px)": () => {
			const tweenHorizontal = gsap.to(pista, {
				x: () => -(pista.scrollWidth - window.innerWidth),
				ease: "none",
				scrollTrigger: {
					trigger: seccion,
					pin: true,
					scrub: 1,
					end: () => `+=${pista.scrollWidth - window.innerWidth}`,
					invalidateOnRefresh: true,
				},
			});

			const quitarEscuchas = [];
			tarjetas.forEach((tarjeta) => {
				gsap.to(tarjeta.querySelectorAll("path, rect, line"), {
					strokeDashoffset: 0,
					duration: 0.8,
					ease: "power2.out",
					stagger: 0.08,
					scrollTrigger: {
						trigger: tarjeta,
						containerAnimation: tweenHorizontal,
						start: "left 85%",
						horizontal: true,
						toggleActions: "play none none reverse",
					},
				});

				if (esTactil) return;

				const alMover = (evento) => {
					const caja = tarjeta.getBoundingClientRect();
					const x = (evento.clientX - caja.left) / caja.width - 0.5;
					const y = (evento.clientY - caja.top) / caja.height - 0.5;
					gsap.to(tarjeta, { rotateY: x * 16, rotateX: -y * 16, duration: 0.4, ease: "power2.out" });
				};
				const alSalir = () => gsap.to(tarjeta, { rotateY: 0, rotateX: 0, duration: 0.6, ease: "power3.out" });
				tarjeta.addEventListener("pointermove", alMover);
				tarjeta.addEventListener("pointerleave", alSalir);
				quitarEscuchas.push(() => {
					tarjeta.removeEventListener("pointermove", alMover);
					tarjeta.removeEventListener("pointerleave", alSalir);
				});
			});

			return () => quitarEscuchas.forEach((quitar) => quitar());
		},
		"(max-width: 900px)": () => {
			tarjetas.forEach((tarjeta) => {
				gsap.to(tarjeta.querySelectorAll("path, rect, line"), {
					strokeDashoffset: 0,
					duration: 0.8,
					ease: "power2.out",
					stagger: 0.08,
					scrollTrigger: {
						trigger: tarjeta,
						start: "top 85%",
						toggleActions: "play none none reverse",
					},
				});
			});
		},
	});
}

/* ===== CÓMO TRABAJAMOS: LÍNEA QUE SE DIBUJA + PASOS ===== */
function iniciarProceso() {
	const contenedor = document.querySelector(".proceso-contenedor");
	const linea = document.querySelector(".proceso-linea path");
	if (!contenedor || !linea) return;

	const longitud = linea.getTotalLength();
	linea.style.strokeDasharray = longitud;
	linea.style.strokeDashoffset = prefiereMenosMovimiento ? 0 : longitud;

	if (!prefiereMenosMovimiento) {
		gsap.to(linea, {
			strokeDashoffset: 0,
			ease: "none",
			scrollTrigger: {
				trigger: contenedor,
				start: "top 70%",
				end: "bottom 60%",
				scrub: 1,
			},
		});
	}

	gsap.utils.toArray(".proceso-paso").forEach((paso) => {
		gsap.to(paso, {
			opacity: 1,
			y: 0,
			duration: 0.7,
			ease: "power3.out",
			scrollTrigger: { trigger: paso, start: "top 78%", toggleActions: "play none none reverse" },
		});
	});
}

/* ===== VIDEO DE FONDO DEL PASO "03 MONTAJE": solo se carga cerca de la pantalla ===== */
function iniciarVideoProceso() {
	const contenedor = document.querySelector("[data-video-fondo]");
	const video = contenedor?.querySelector("video");
	if (!contenedor || !video || prefiereMenosMovimiento) return; // reduced-motion: se queda con el poster

	const observador = new IntersectionObserver(
		(entradas) => {
			entradas.forEach((entrada) => {
				if (!entrada.isIntersecting) return;
				video.src = video.dataset.src;
				video.load();
				video.play().catch(() => {});
				observador.unobserve(contenedor);
			});
		},
		{ rootMargin: "200px" }
	);
	observador.observe(contenedor);
}

export function iniciarSeccionesFase2() {
	iniciarMarquesina();
	iniciarServiciosHorizontal();
	iniciarProceso();
	iniciarVideoProceso();
}
