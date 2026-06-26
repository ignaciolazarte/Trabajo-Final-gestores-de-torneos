const URL_EQUIPOS = "http://localhost:3000/equipos";
const URL_JUGADORES = "http://localhost:3000/jugadores";

const btnGuardar = document.getElementById("btn-guardar-jugador");
let listaEquiposGlobal = [];

function mostrarAlertaDb() {
    alert("No se pudo levantar el archivo db.json. Verificá que el servidor esté corriendo con 'npx json-server db.json' y que el archivo exista.");
}

function obtenerValoresFormularioJugador() {
    return {
        id: document.getElementById("jug-id-editar")?.value || "",
        nombre: document.getElementById("jug-nombre")?.value.trim() || "",
        posicion: document.getElementById("jug-posicion")?.value || "",
        equipoId: document.getElementById("jug-equipo")?.value || ""
    };
}

function actualizarEstadoFormularioJugador(modoEdicion) {
    const titulo = document.getElementById("titulo-form-jugador");

    if (btnGuardar) {
        btnGuardar.textContent = modoEdicion ? "Actualizar Cambios" : "Guardar Jugador";
        btnGuardar.className = modoEdicion
            ? "btn btn-warning w-100 fw-bold"
            : "btn btn-success w-100 fw-bold";
    }

    if (titulo) {
        titulo.textContent = modoEdicion ? "Modificar Datos del Jugador" : "Registrar Nuevo Jugador";
    }
}

async function inicializarEquipos() {
    try {
        const res = await axios.get(URL_EQUIPOS);
        listaEquiposGlobal = res.data || [];

        const selectEquipo = document.getElementById("jug-equipo");
        const filtroEquipo = document.getElementById("filtro-equipo");

        if (selectEquipo) {
            selectEquipo.innerHTML = '<option value="">Sin equipo</option>';
            listaEquiposGlobal.forEach((equipo) => {
                selectEquipo.innerHTML += `<option value="${equipo.id}">${equipo.nombre}</option>`;
            });
        }

        if (filtroEquipo) {
            filtroEquipo.innerHTML = '<option value="">Ver todos los equipos</option>';
            listaEquiposGlobal.forEach((equipo) => {
                filtroEquipo.innerHTML += `<option value="${equipo.id}">${equipo.nombre}</option>`;
            });
        }

        await cargarJugadores();
    } catch (error) {
        console.error("Error al inicializar equipos:", error);
        mostrarAlertaDb();
    }
}

async function cargarJugadores() {
    const tbody = document.getElementById("tabla-jugadores");
    const filtroEquipo = document.getElementById("filtro-equipo");

    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="5" class="text-muted text-center py-4">Cargando jugadores...</td></tr>';

    try {
        const res = await axios.get(URL_JUGADORES);
        const jugadores = res.data || [];
        const filtro = filtroEquipo ? filtroEquipo.value : "";
        const filtrados = filtro
            ? jugadores.filter((jugador) => String(jugador.equipoId) === String(filtro))
            : jugadores;

        tbody.innerHTML = "";

        if (filtrados.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-muted text-center py-4">No hay jugadores registrados.</td></tr>';
            return;
        }

        filtrados.forEach((jugador) => {
            const equipo = listaEquiposGlobal.find((item) => String(item.id) === String(jugador.equipoId));
            const fila = document.createElement("tr");
            fila.innerHTML = `
                <td><span class="badge bg-light text-dark border">${jugador.id}</span></td>
                <td class="fw-bold text-dark">${jugador.nombre}</td>
                <td><span class="badge bg-secondary">${jugador.posicion}</span></td>
                <td class="text-primary fw-semibold">${equipo ? equipo.nombre : "Sin Equipo"}</td>
                <td class="text-end">
                    <button class="btn btn-sm btn-warning me-1 fw-bold text-dark btn-editar">Editar</button>
                    <button class="btn btn-sm btn-danger fw-bold btn-eliminar">Borrar</button>
                </td>`;

            fila.querySelector(".btn-editar")?.addEventListener("click", () => prepararEditar(jugador));
            fila.querySelector(".btn-eliminar")?.addEventListener("click", () => eliminarJugador(jugador.id));
            tbody.appendChild(fila);
        });
    } catch (error) {
        console.error("Error al cargar jugadores:", error);
        tbody.innerHTML = '<tr><td colspan="5" class="text-danger text-center py-4">No se pudieron cargar los jugadores.</td></tr>';
        mostrarAlertaDb();
    }
}

btnGuardar?.addEventListener("click", async () => {
    const { id, nombre, posicion, equipoId } = obtenerValoresFormularioJugador();

    if (!nombre) {
        alert("Ingresá el nombre del jugador.");
        return;
    }

    // BUGFIX: usar PATCH en lugar de PUT para no borrar campos no incluidos
    const payload = { nombre, posicion, equipoId: equipoId || null };

    try {
        if (id) {
            await axios.patch(`${URL_JUGADORES}/${id}`, payload);
        } else {
            await axios.post(URL_JUGADORES, payload);
        }

        resetearFormularioJugador();
        await cargarJugadores();
    } catch (error) {
        console.error("Error al guardar jugador:", error);
        mostrarAlertaDb();
    }
});

function prepararEditar(jugador) {
    document.getElementById("jug-id-editar").value = jugador.id;
    document.getElementById("jug-nombre").value = jugador.nombre;
    document.getElementById("jug-posicion").value = jugador.posicion;
    document.getElementById("jug-equipo").value = jugador.equipoId || "";
    actualizarEstadoFormularioJugador(true);
}

function resetearFormularioJugador() {
    document.getElementById("jug-id-editar").value = "";
    document.getElementById("jug-nombre").value = "";
    document.getElementById("jug-posicion").selectedIndex = 0;
    document.getElementById("jug-equipo").selectedIndex = 0;
    actualizarEstadoFormularioJugador(false);
}

async function eliminarJugador(id) {
    if (!confirm("¿Eliminar jugador?")) return;

    try {
        await axios.delete(`${URL_JUGADORES}/${id}`);
        await cargarJugadores();
    } catch (error) {
        console.error("Error al eliminar jugador:", error);
        mostrarAlertaDb();
    }
}

document.getElementById("filtro-equipo")?.addEventListener("change", cargarJugadores);
document.addEventListener("DOMContentLoaded", inicializarEquipos);
