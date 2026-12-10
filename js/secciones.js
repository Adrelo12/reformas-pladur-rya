import { prefiereMenosMovimiento, esMovil } from "./config.js";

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

	let tweenHorizontal = null;
	if (!prefiereMenosMovimiento) {
		tweenHorizontal = gsap.to(pista, {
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
	}

	tarjetas.forEach((tarjeta) => {
		const trazos = tarjeta.querySelectorAll("path, rect, line");

		gsap.to(trazos, {
			strokeDashoffset: 0,
			duration: 0.8,
			ease: "power2.out",
			stagger: 0.08,
			scrollTrigger: {
				trigger: tarjeta,
				containerAnimation: tweenHorizontal || undefined,
				start: "left 85%",
				horizontal: !!tweenHorizontal,
				toggleActions: "play none none reverse",
			},
		});

		if (esMovil || prefiereMenosMovimiento) return;

		tarjeta.addEventListener("pointermove", (evento) => {
			const caja = tarjeta.getBoundingClientRect();
			const x = (evento.clientX - caja.left) / caja.width - 0.5;
			const y = (evento.clientY - caja.top) / caja.height - 0.5;
			gsap.to(tarjeta, { rotateY: x * 16, rotateX: -y * 16, duration: 0.4, ease: "power2.out" });
		});
		tarjeta.addEventListener("pointerleave", () => {
			gsap.to(tarjeta, { rotateY: 0, rotateX: 0, duration: 0.6, ease: "power3.out" });
		});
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

export function iniciarSeccionesFase2() {
	iniciarMarquesina();
	iniciarServiciosHorizontal();
	iniciarProceso();
}
