const API_URL = "http://localhost:3000/equipos";
const URL_JUGADORES = "http://localhost:3000/jugadores";

let idEquipoEditando = null;
const btnGuardar = document.getElementById("btn-guardar");

function mostrarAlertaDb() {
    alert("No se pudo levantar el archivo db.json. Verificá que el servidor esté corriendo con 'npx json-server db.json' y que el archivo exista.");
}

function obtenerCamposFormulario() {
    return {
        nombre: document.getElementById("ins-nombre")?.value.trim() || "",
        color: document.getElementById("ins-color")?.value || "#2563eb"
    };
}

function actualizarEstadoFormulario(modoEdicion) {
    const titulo = document.getElementById("titulo-form");

    if (btnGuardar) {
        btnGuardar.textContent = modoEdicion ? "Actualizar Cambios" : "Guardar Equipo";
        btnGuardar.className = modoEdicion
            ? "btn btn-warning w-100 fw-bold"
            : "btn btn-success w-100 fw-bold";
    }

    if (titulo) {
        titulo.textContent = modoEdicion ? "Modificar Equipo" : "Registrar Nuevo Equipo";
    }
}

function resetearFormulario() {
    idEquipoEditando = null;
    document.getElementById("ins-nombre").value = "";
    document.getElementById("ins-color").value = "#2563eb";
    actualizarEstadoFormulario(false);
}

async function cargarEquipos() {
    const listaTbody = document.getElementById("lista");
    if (!listaTbody) return;

    listaTbody.innerHTML = "<tr><td colspan='3' class='text-muted text-center py-3'>Cargando equipos...</td></tr>";

    try {
        const respuesta = await axios.get(API_URL);
        const equipos = respuesta.data || [];

        if (equipos.length === 0) {
            listaTbody.innerHTML = "<tr><td colspan='3' class='text-muted text-center py-3'>No hay equipos cargados.</td></tr>";
            return;
        }

        listaTbody.innerHTML = "";

        equipos.forEach((equipo) => {
            const fila = document.createElement("tr");
            fila.innerHTML = `
                <td class="fw-semibold">${equipo.id}</td>
                <td>
                    <span class="color-dot border" style="background-color: ${equipo.color};"></span>
                    <span class="fw-bold ms-2">${equipo.nombre}</span>
                </td>
                <td class="text-end">
                    <button class="btn btn-sm btn-warning btn-editar me-1 fw-bold">Editar</button>
                    <button class="btn btn-sm btn-danger btn-eliminar fw-bold">Eliminar</button>
                </td>`;

            fila.querySelector(".btn-editar")?.addEventListener("click", () => prepararEditar(equipo.id, equipo.nombre, equipo.color));
            fila.querySelector(".btn-eliminar")?.addEventListener("click", () => eliminarEquipo(equipo.id));
            listaTbody.appendChild(fila);
        });
    } catch (error) {
        console.error("Error al cargar equipos:", error);
        listaTbody.innerHTML = "<tr><td colspan='3' class='text-danger text-center py-3'>No se pudieron cargar los equipos.</td></tr>";
        mostrarAlertaDb();
    }
}

async function guardarEquipo() {
    const { nombre, color } = obtenerCamposFormulario();

    if (!nombre) {
        alert("Por favor, ingresá el nombre del equipo.");
        return;
    }

    try {
        if (idEquipoEditando === null) {
            await axios.post(API_URL, { nombre, color });
        } else {
            await axios.patch(`${API_URL}/${idEquipoEditando}`, { nombre, color });
        }

        resetearFormulario();
        await cargarEquipos();
    } catch (error) {
        console.error("Error al guardar equipo:", error);
        mostrarAlertaDb();
    }
}

async function eliminarJugadoresDelEquipo(equipoId) {
    try {
        const respuesta = await axios.get(URL_JUGADORES);
        const jugadores = respuesta.data || [];
        const jugadoresDelEquipo = jugadores.filter((jugador) => String(jugador.equipoId) === String(equipoId));

        await Promise.all(
            jugadoresDelEquipo.map((jugador) => axios.delete(`${URL_JUGADORES}/${jugador.id}`))
        );
    } catch (error) {
        console.error("Error al eliminar jugadores del equipo:", error);
        throw error;
    }
}

async function eliminarEquipo(id) {
    if (!confirm("¿Eliminar equipo y todos sus jugadores asociados?")) return;

    try {
        await eliminarJugadoresDelEquipo(id);
        await axios.delete(`${API_URL}/${id}`);
        await cargarEquipos();
    } catch (error) {
        console.error("Error al eliminar equipo:", error);
        mostrarAlertaDb();
    }
}

function prepararEditar(id, nombre, color) {
    idEquipoEditando = id;
    document.getElementById("ins-nombre").value = nombre;
    document.getElementById("ins-color").value = color;
    actualizarEstadoFormulario(true);
}

btnGuardar?.addEventListener("click", guardarEquipo);
document.addEventListener("DOMContentLoaded", cargarEquipos);
