const URL_EQUIPOS = "http://localhost:3000/equipos";
const URL_PARTIDOS = "http://localhost:3000/partidos";

let listaEquiposGlobal = [];
let listaPartidosGlobal = [];

const btnNuevoPartido = document.getElementById("btn-nuevo-partido");
const btnCancelarPartido = document.getElementById("btn-cancelar-partido");
const btnGuardarPartido = document.getElementById("btn-guardar-partido");
const contenedorForm = document.getElementById("contenedor-formulario-partido");

function mostrarAlertaDb() {
    alert("No se pudo levantar el archivo db.json. Verificá que el servidor esté corriendo con 'npx json-server db.json' y que el archivo exista.");
}

// BUGFIX: normalizarPartido unificado — siempre usa equipo1Id/equipo2Id/golesEquipo1/golesEquipo2
function normalizarPartido(partido) {
    const equipo1Id = String(partido.equipo1Id ?? partido.localId ?? "");
    const equipo2Id = String(partido.equipo2Id ?? partido.visitanteId ?? "");
    const golesEquipo1 = partido.golesEquipo1 ?? partido.golesLocal ?? null;
    const golesEquipo2 = partido.golesEquipo2 ?? partido.golesVisitante ?? null;
    const tieneGoles = golesEquipo1 !== null && golesEquipo2 !== null;
    const estado = partido.estado ?? (tieneGoles ? "Finalizado" : "Pendiente");

    return {
        ...partido,
        equipo1Id,
        equipo2Id,
        golesEquipo1: tieneGoles ? Number(golesEquipo1) : null,
        golesEquipo2: tieneGoles ? Number(golesEquipo2) : null,
        estado
    };
}

async function inicializarFormulario() {
    try {
        const res = await axios.get(URL_EQUIPOS);
        listaEquiposGlobal = res.data || [];

        const selectLocal = document.getElementById("partido-local");
        const selectVisitante = document.getElementById("partido-visitante");

        if (selectLocal && selectVisitante) {
            selectLocal.innerHTML = '<option value="">Seleccionar...</option>';
            selectVisitante.innerHTML = '<option value="">Seleccionar...</option>';

            listaEquiposGlobal.forEach((equipo) => {
                const option = `<option value="${equipo.id}">${equipo.nombre}</option>`;
                selectLocal.innerHTML += option;
                selectVisitante.innerHTML += option;
            });
        }

        await cargarDatos();
    } catch (error) {
        console.error("Error al inicializar partidos:", error);
        mostrarAlertaDb();
    }
}

function calcularTabla(partidos) {
    const tabla = {};

    listaEquiposGlobal.forEach((equipo) => {
        tabla[equipo.id] = {
            id: equipo.id,
            nombre: equipo.nombre,
            color: equipo.color,
            pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0
        };
    });

    partidos.forEach((partido) => {
        // BUGFIX: verificar que el partido es finalizado y tiene goles válidos
        if (partido.estado !== "Finalizado" || partido.golesEquipo1 === null || partido.golesEquipo2 === null) return;

        const equipo1 = tabla[partido.equipo1Id];
        const equipo2 = tabla[partido.equipo2Id];
        // BUGFIX: ignorar partidos con equipos que ya no existen en la base
        if (!equipo1 || !equipo2) return;

        const goles1 = Number(partido.golesEquipo1);
        const goles2 = Number(partido.golesEquipo2);

        equipo1.pj++; equipo2.pj++;
        equipo1.gf += goles1; equipo1.gc += goles2;
        equipo2.gf += goles2; equipo2.gc += goles1;

        if (goles1 > goles2) {
            equipo1.g++; equipo1.pts += 3; equipo2.p++;
        } else if (goles2 > goles1) {
            equipo2.g++; equipo2.pts += 3; equipo1.p++;
        } else {
            equipo1.e++; equipo2.e++; equipo1.pts++; equipo2.pts++;
        }
    });

    return Object.values(tabla).sort(
        (a, b) => b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || a.nombre.localeCompare(b.nombre)
    );
}

function renderizarFixture(partidos) {
    const tbody = document.getElementById("cuerpo-fixture-tabla");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (partidos.length === 0) {
        tbody.innerHTML = "<tr><td colspan='7' class='text-muted text-center py-3'>No hay partidos cargados.</td></tr>";
        return;
    }

    partidos.forEach((partido, index) => {
        const local = listaEquiposGlobal.find((equipo) => String(equipo.id) === String(partido.equipo1Id));
        const visitante = listaEquiposGlobal.find((equipo) => String(equipo.id) === String(partido.equipo2Id));

        // BUGFIX: mostrar igualmente aunque el equipo ya no exista
        const localNombre = local ? local.nombre : `Equipo #${partido.equipo1Id} (eliminado)`;
        const localColor = local ? local.color : "#999";
        const visitanteNombre = visitante ? visitante.nombre : `Equipo #${partido.equipo2Id} (eliminado)`;
        const visitanteColor = visitante ? visitante.color : "#999";

        const finalizado = partido.estado === "Finalizado";
        const fila = document.createElement("tr");
        fila.innerHTML = `
            <td class="text-muted fw-bold">${index + 1}</td>
            <td class="text-dark text-start"><span class="color-dot me-2" style="background-color: ${localColor};"></span>${localNombre}</td>
            <td class="text-white fw-bold">${finalizado ? partido.golesEquipo1 : "-"} — ${finalizado ? partido.golesEquipo2 : "-"}</td>
            <td class="text-dark text-start"><span class="color-dot me-2" style="background-color: ${visitanteColor};"></span>${visitanteNombre}</td>
            <td class="text-muted fw-semibold">${partido.fecha || "Sin fecha"}</td>
            <td><span class="badge badge-status px-2 py-1 rounded ${finalizado ? "status-finalizado" : "status-pendiente"}">${partido.estado}</span></td>
            <td class="text-end">
                <button class="btn btn-sm btn-link text-muted p-0 me-2 text-decoration-none btn-editar fw-bold">EDITAR</button>
                <button class="btn btn-sm btn-link text-muted p-0 text-decoration-none btn-eliminar fw-bold">BORRAR</button>
            </td>`;

        fila.querySelector(".btn-editar")?.addEventListener("click", () => prepararEditarPartido(partido));
        fila.querySelector(".btn-eliminar")?.addEventListener("click", () => eliminarPartido(partido.id));
        tbody.appendChild(fila);
    });
}

function renderizarTabla(partidos) {
    const tbody = document.getElementById("cuerpo-tabla-posiciones");
    if (!tbody) return;

    tbody.innerHTML = "";

    calcularTabla(partidos).forEach((equipo, index) => {
        const fila = document.createElement("tr");
        fila.innerHTML = `
            <td><strong>${index + 1}</strong></td>
            <td class="text-start fw-bold text-dark"><span class="color-dot me-2" style="background-color: ${equipo.color};"></span>${equipo.nombre}</td>
            <td>${equipo.pj}</td><td>${equipo.g}</td><td>${equipo.e}</td><td>${equipo.p}</td>
            <td>${equipo.gf}</td><td>${equipo.gc}</td>
            <td class="fw-bold">${equipo.gf - equipo.gc}</td>
            <td class="fw-bold text-primary">${equipo.pts}</td>`;
        tbody.appendChild(fila);
    });
}

function renderizarGoleadores(partidos) {
    const tbody = document.getElementById("cuerpo-tabla-goleadores");
    if (!tbody) return;

    tbody.innerHTML = "";
    const conteo = {};

    partidos.forEach((partido) => {
        if (partido.estado !== "Finalizado") return;

        `${partido.goleadores1 || ""},${partido.goleadores2 || ""}`.split(",").forEach((item) => {
            let texto = item.trim();
            if (!texto) return;

            let goles = 1;
            const regex = /\(([^)]+)\)/;
            const match = regex.exec(texto);

            if (match) {
                goles = parseInt(match[1], 10) || 1;
                texto = texto.replace(regex, "").trim();
            }

            if (texto) {
                conteo[texto] = (conteo[texto] || 0) + goles;
            }
        });
    });

    const ranking = Object.entries(conteo).sort((a, b) => b[1] - a[1]);
    if (!ranking.length) {
        tbody.innerHTML = "<tr><td colspan='3' class='text-muted py-3'>Sin goles registrados.</td></tr>";
        return;
    }

    ranking.forEach(([jugador, goles], index) => {
        const fila = document.createElement("tr");
        fila.innerHTML = `<td><strong>${index + 1}</strong></td><td class="text-start fw-semibold text-white">${jugador}</td><td><span class="badge bg-success px-3">${goles} Goles</span></td>`;
        tbody.appendChild(fila);
    });
}

async function cargarDatos() {
    try {
        const res = await axios.get(URL_PARTIDOS);
        listaPartidosGlobal = (res.data || []).map(normalizarPartido);
        renderizarFixture(listaPartidosGlobal);
        renderizarTabla(listaPartidosGlobal);
        renderizarGoleadores(listaPartidosGlobal);
    } catch (error) {
        console.error("Error al cargar partidos:", error);
        mostrarAlertaDb();
    }
}

btnGuardarPartido?.addEventListener("click", async () => {
    const id = document.getElementById("partido-id-editar").value;
    const localId = document.getElementById("partido-local").value;
    const visitanteId = document.getElementById("partido-visitante").value;
    const fecha = document.getElementById("partido-fecha").value;
    const estado = document.getElementById("partido-estado").value;

    if (!localId || !visitanteId || !fecha) {
        alert("Completá los campos obligatorios: equipos y fecha.");
        return;
    }

    // BUGFIX: validar que los equipos no sean el mismo
    if (localId === visitanteId) {
        alert("El equipo local y el visitante no pueden ser el mismo.");
        return;
    }

    const golesL = parseInt(document.getElementById("partido-goles-l").value, 10);
    const golesV = parseInt(document.getElementById("partido-goles-v").value, 10);

    const payload = {
        equipo1Id: localId,
        equipo2Id: visitanteId,
        fecha,
        estado,
        golesEquipo1: estado === "Finalizado" ? (isNaN(golesL) ? 0 : golesL) : null,
        golesEquipo2: estado === "Finalizado" ? (isNaN(golesV) ? 0 : golesV) : null
    };

    try {
        if (id) {
            await axios.put(`${URL_PARTIDOS}/${id}`, payload);
        } else {
            await axios.post(URL_PARTIDOS, payload);
        }

        resetearFormularioPartido();
        contenedorForm?.classList.add("d-none");
        await cargarDatos();
    } catch (error) {
        console.error("Error al guardar partido:", error);
        mostrarAlertaDb();
    }
});

function prepararEditarPartido(partido) {
    contenedorForm?.classList.remove("d-none");
    document.getElementById("partido-id-editar").value = partido.id;
    document.getElementById("partido-local").value = partido.equipo1Id;
    document.getElementById("partido-visitante").value = partido.equipo2Id;
    document.getElementById("partido-fecha").value = partido.fecha || "";
    document.getElementById("partido-goles-l").value = partido.golesEquipo1 ?? 0;
    document.getElementById("partido-goles-v").value = partido.golesEquipo2 ?? 0;
    document.getElementById("partido-estado").value = partido.estado;
}

async function eliminarPartido(id) {
    if (!confirm("¿Eliminar partido?")) return;

    try {
        await axios.delete(`${URL_PARTIDOS}/${id}`);
        await cargarDatos();
    } catch (error) {
        console.error("Error al eliminar partido:", error);
        mostrarAlertaDb();
    }
}

function resetearFormularioPartido() {
    document.getElementById("partido-id-editar").value = "";
    document.getElementById("partido-local").value = "";
    document.getElementById("partido-visitante").value = "";
    document.getElementById("partido-fecha").value = "";
    document.getElementById("partido-goles-l").value = 0;
    document.getElementById("partido-goles-v").value = 0;
    document.getElementById("partido-estado").value = "Pendiente";
}

btnNuevoPartido?.addEventListener("click", () => {
    resetearFormularioPartido();
    contenedorForm?.classList.toggle("d-none");
});

btnCancelarPartido?.addEventListener("click", () => contenedorForm?.classList.add("d-none"));
document.addEventListener("DOMContentLoaded", inicializarFormulario);
