import React , { useEffect, useState, useRef, useCallback } from 'react';
import axios from 'axios';
import { useCookies } from 'react-cookie';
import { BACKEND_SERVER } from '../../constantes';
import { Container, Row, Table, Modal, Button, Form, Badge } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { Trash, PencilFill, Truck, DoorClosed, Upload, FileEarmarkText, PlusCircle } from 'react-bootstrap-icons';
import CargasFiltro, { normaliza } from './cargas_carga_filtro';
import CargasNuevaModal from './cargas_carga_nueva';
import useInterval from '../utilidades/use_interval';
import CargaPesar from './cargas_carga_camion';
import CargaEditar from './cargas_carga_editar';

const DESTREZA_POR_ID = { 1: 'bascula', 2: 'almacen', 3: 'oficina', 4: 'oficina_2' };
const obtenerDestrezas = (user) => {
    const perfil = user['tec-user'] && user['tec-user'].perfil;
    const lista = (perfil && perfil.destrezas_cargas) || [];
    if (lista.length === 0) {
        console.warn('El usuario no tiene destrezas de cargas asignadas');
    }
    return lista.map(d => {
        if (d && typeof d === 'object') return normaliza(d.nombre);
        return DESTREZA_POR_ID[d] || normaliza(d);
    });
};

// El serializer ya devuelve las fechas formateadas
const formatoFecha = (valor) => valor || '';
//const formatoFechaHora = (valor) => valor || '';
const formatoHora = (valor) => valor || '';

const ORDEN_SITUACION = { 
    //1. Previsto
    //2. N.A.
    //3. OK
    //4. Pendiente Documentación
    //5. Terminado
    //la ordenadción que hemos previsto según nuestra destreza

    bascula:   [1, 2, 3, 4, 5],   // Previsto, N.A., OK, no verá como predeterminado ni pend. docu ni los terminados
    almacen:   [3, 2, 1, 4, 5],   // OK, N.A., Previsto, no verá como predeterminado ni pend. docu ni los terminados
    oficina:   [4, 2, 3, 1, 5],   // Pend. Documentación, N.A., OK, Previsto, Terminado
    oficina_2: [4, 2, 3, 1, 5]    // igual que Oficina, pero no verá los Terminados como predeterminado
};

const PARA_CARGAR = 3;        // OK
const TERMINADO = 5;          // Situación: Terminado
const ESTADO_TERMINADO = 2;   // Estado de la carga: terminado

const tieneBruto = (c) => Number.isInteger(parseInt(c.bruto));
const esTerminadoSit = (s) => s && (s.id === TERMINADO || normaliza(s.nombre_situacion) === 'terminado');

const esPrevisto = (s) => s && (s.id === 1 || normaliza(s.nombre_situacion) === 'previsto');

const estiloBadge = (s) => esPrevisto(s)
    ? { backgroundColor: 'transparent', color: '#000' }
    : { backgroundColor: s.color, color: '#fff' };

const CargasLista = () => {
    const [token] = useCookies(['tec-token']);
    const [user] = useCookies(['tec-user']);
    const [cargas, setCargas] = useState([]);
    const [filtro, setFiltro] = useState(null);
    const [show, setShow] = useState(false);
    const [showPuerta, setShowPuerta] = useState(false);
    const [carga, setCarga] = useState(null);
    const inputArchivo = useRef(null);
    const cargaSubiendo = useRef(null);
    const [showNueva, setShowNueva] = useState(false);

    const destrezas = obtenerDestrezas(user);
    const esBascula = destrezas.includes('bascula');
    const esAlmacen = destrezas.includes('almacen');
    const esOficina = destrezas.includes('oficina');
    const esOficina2 = destrezas.includes('oficina_2');
    const esAdminOficina = esOficina || esOficina2;

    const verChecks = esAdminOficina;
    const verArchivo = esBascula || esAlmacen || esAdminOficina;
    const puedeSubirArchivo = esAdminOficina;
    const matriculaEsBoton = esBascula;

    const verCamion = esBascula || esAdminOficina;
    const verLapiz = esAdminOficina;
    const verPuerta = esAlmacen || esAdminOficina;
    const verPapelera = esAdminOficina;
    const verAcciones = verCamion || verLapiz || verPuerta || verPapelera;

    // fecha_salida para separar en fecha y hora
    const fechaSalida = (valor) => (valor ? valor.split(' ')[0] : '');
    const horaSalida = (valor) => (valor ? valor.split(' ')[1] || '' : '');

    //----------------------- Para abrir y cerrar los modales -----------------------------

    const [showPesar, setShowPesar] = useState(false);
    const [cargaSel, setCargaSel] = useState(null);
    const [showEditar, setShowEditar] = useState(false);
    const [cargaEditarSel, setCargaEditarSel] = useState(null);

    const abrirPesar = (id) => { setCargaSel(id); setShowPesar(true); };
    const abrirEditar = (id) => { setCargaEditarSel(id); setShowEditar(true); };

    // El usuario no debe tener varias destrezas pero si por error las tiene, manda la primera de esta lista
    const destrezaOrden = ['oficina', 'oficina_2', 'almacen', 'bascula'].find(d => destrezas.includes(d));
    const ordenSituacion = destrezaOrden ? ORDEN_SITUACION[destrezaOrden].join(',') : '';

    const actualiza_lista = useCallback(() => {
        filtro && axios.get(BACKEND_SERVER + '/api/cargas/lista/' + filtro.query, {
            headers: { 'Authorization': `token ${token['tec-token']}` }
        })
        .then(res => {
            setCargas(res.data);
            console.log('LA LISTAAAAAA: ',res.data);
        })
        .catch(err => console.log(err));
    }, [token, filtro]);

    useInterval(actualiza_lista,10000);

    useEffect(()=>{
        actualiza_lista();
    },[actualiza_lista]);

    // Estable para que el filtro no se dispare en bucle
    const actualizaFiltro = useCallback(obj => {
        setFiltro(obj);
    }, []);

    const handleTrashClick = (carga) => {
        setShow(true);
        setCarga(carga);
    }

    const handleGateClick = (carga) => {
        setShowPuerta(true);
        setCarga(carga);
    }

    // Botón para el de la báscula, para mandar a pesar, pendiente de enlazar. Mejor hacer ventana emergente??
    const handleMatriculaClick = (carga) => {
        console.log('Matrícula pulsada: ' + carga.matricula);
    }

    const handleClose = () => setShow(false);
    const handleClosePuerta = () => setShowPuerta(false);

    const actualizarCarga = (id, cambios) => {
        setCargas(prev => prev.map(c => (c.id === id ? { ...c, ...cambios } : c)));
    }

    const borrarCarga = () => {
        axios.delete(BACKEND_SERVER + `/api/cargas/carga/${carga.id}/`, {
            headers: {
                'Authorization': `token ${token['tec-token']}`
              }
            })
            .then(res => {
                const cargasActual = cargas.filter(c => c.id !== carga.id);
                setCargas(cargasActual);
                setShow(false);
                setCarga(null);
            })
            .catch(err => {console.log(err);})
    }

    const guardarPuerta = () => {
        axios.patch(BACKEND_SERVER + `/api/cargas/carga/${carga.id}/`,
            {puerta: Number(carga.puerta)},
            {
            headers: {
                'Authorization': `token ${token['tec-token']}`
              }
            })
            .then(res => {
                setShowPuerta(false);
                actualiza_lista();
            })
            .catch(err => {console.log(err);})

        axios.post(BACKEND_SERVER + `/api/cargas/llamada/`,
            {   carga: carga.id,
                puerta: Number(carga.puerta)},
            {
            headers: {
                'Authorization': `token ${token['tec-token']}`
              }
            })
            .then(res => {
                console.log(res.data);
            })
            .catch(err => {console.log(err);})
    }

    const handleInputChange = (event) => {
        setCarga({
            ...carga,
            [event.target.name] : event.target.value
        })
    }

    const cambiarCheck = (c, campo) => {
        const nuevoValor = !c[campo];
        const cambios = { [campo]: nuevoValor };

        // Estado de los dos checks tras este cambio
        const docEntregada = campo === 'documentacion_entregada' ? nuevoValor : !!c.documentacion_entregada;
        const albaran = campo === 'albaran_agencia' ? nuevoValor : !!c.albaran_agencia;

        // Tipo 1: hacen falta los dos checks documentación y albarán. Resto de tipos: solo la documentación
        const checksCompletos = docEntregada && (c.tipo_carga !== 1 || albaran);
        const terminada = tieneBruto(c) && checksCompletos;
        if (terminada) {
            cambios.situacion = TERMINADO;
            cambios.estado = ESTADO_TERMINADO;
        }

        axios.patch(BACKEND_SERVER + `/api/cargas/carga/${c.id}/`,
            cambios,
            { headers: { 'Authorization': `token ${token['tec-token']}` } })
            .then(() => {
                actualizarCarga(c.id, { [campo]: nuevoValor });
                if (terminada) actualiza_lista();   // refresca situación y estado si cambiamos el check
            })
            .catch(err => {console.log(err);})
    }

    const elegirArchivo = (c) => {
        cargaSubiendo.current = c;
        inputArchivo.current.click();
    }

    const subirArchivo = (event) => {
        const archivo = event.target.files[0];
        const c = cargaSubiendo.current;
        if (!archivo || !c) return;

        const formData = new FormData();
        formData.append('archivo', archivo);

        // Con tara y remolque, al subir el documento pasa a OK
        const listaParaCargar = c.tara && c.remolque;
        if (listaParaCargar) formData.append('situacion', PARA_CARGAR);

        axios.patch(BACKEND_SERVER + `/api/cargas/carga/${c.id}/`, formData, {
            headers: {
                'Authorization': `token ${token['tec-token']}`,
                'Content-Type': 'multipart/form-data'
            }
            })
            .then(res => {
                actualizarCarga(c.id, { archivo: res.data.archivo });
                if (listaParaCargar) actualiza_lista();   // refresca la Situación
            })
            .catch(err => {console.log(err);})

        event.target.value = '';
    }

    const cargasMostradas = cargas || [];
    const hayAlbaranAgencia = verChecks && cargasMostradas.some(c => c.tipo_carga === 1);

    const colorFondoFila = (s) => {
        if (!s || esPrevisto(s) || !/^#[0-9a-f]{6}$/i.test(s.color)) return undefined;
        return s.color + '33';
    };

    return (
        <Container fluid>
            <Row className="justify-content-center">
                    <CargasFiltro actualizaFiltro={actualizaFiltro}
                        esOficina={esOficina}
                        esAdminOficina={esAdminOficina}
                        ordenSituacion={ordenSituacion} />
            </Row>
            <Row>
                <div className="w-100 d-flex align-items-center mb-2">
                    <h5 className="mb-0 mr-3">Lista de cargas</h5>
                    {esAdminOficina &&
                        <Button size="sm" variant="primary" onClick={() => setShowNueva(true)}>
                            <PlusCircle className="mr-1" /> Nueva carga
                        </Button>}
                </div>
                <Table bordered hover size="sm" responsive>
                    <thead>
                        <tr>
                            <th>Fecha prevista</th>
                            <th>Cliente</th>
                            <th>Destino</th>
                            <th>Agencia</th>
                            <th>Teléfono</th>
                            <th>Matrícula</th>
                            <th>Remolque</th>
                            <th>Fecha entrada</th>
                            <th>Hora entrada</th>
                            <th>Tara</th>
                            <th>Fecha salida</th>
                            <th>Hora salida</th>
                            <th>Bruto</th>
                            <th>Peso</th>
                            {/* <th>Puerta</th> */}
                            <th>Situación</th>
                            {verChecks && <th className="text-center">Doc. entregada</th>}
                            {hayAlbaranAgencia && <th className="text-center">Albarán agencia</th>}
                            {(verAcciones || verArchivo) && <th>Acciones</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {cargasMostradas.map( c => {
                            const peso = parseInt(c.bruto)>parseInt(c.tara) ? c.bruto - c.tara : null;
                            return (
                                <tr key={c.id} style={{ backgroundColor: colorFondoFila(c.situacion) }}>
                                    <td>{formatoFecha(c.fecha_prevista)}</td>
                                    <td>{c.cliente}</td>
                                    <td>{c.destino}</td>
                                    <td>{c.agencia && c.agencia.nombre}</td>
                                    <td>{c.telefono}</td>
                                    <td
                                        onClick={matriculaEsBoton ? () => abrirPesar(c.id) : undefined}
                                        style={matriculaEsBoton ? { cursor: 'pointer' } : undefined}
                                        className={matriculaEsBoton ? 'text-primary' : ''}
                                        title={matriculaEsBoton ? 'Abrir carga' : undefined}
                                    >
                                        {c.matricula}
                                    </td>
                                    <td>{c.remolque}</td>
                                    <td>{formatoFecha(c.fecha_entrada)}</td>
                                    <td>{formatoHora(c.hora_entrada)}</td>
                                    <td>{c.tara}</td>
                                    <td>{fechaSalida(c.fecha_salida)}</td>
                                    <td>{horaSalida(c.fecha_salida)}</td>
                                    <td>{c.bruto}</td>
                                    <td>{peso}</td>
                                    {/* <td>{c.puerta}</td> */}
                                    <td>
                                        {c.situacion &&
                                            <Badge style={estiloBadge(c.situacion)}>
                                                {c.situacion.nombre_situacion}
                                            </Badge>}
                                    </td>
                                    {verChecks &&
                                        <td className="text-center">
                                            <Form.Check
                                                type="checkbox"
                                                checked={!!c.documentacion_entregada}
                                                disabled={!tieneBruto(c) || esTerminadoSit(c.situacion)}
                                                onChange={() => cambiarCheck(c, 'documentacion_entregada')} />
                                        </td>}
                                    {hayAlbaranAgencia &&
                                        <td className="text-center">
                                            {c.tipo_carga === 1 &&
                                                <Form.Check
                                                    type="checkbox"
                                                    checked={!!c.albaran_agencia}
                                                    disabled={!tieneBruto(c) || esTerminadoSit(c.situacion)}
                                                    onChange={() => cambiarCheck(c, 'albaran_agencia')} />}
                                        </td>}  
                                    {(verAcciones || verArchivo) &&
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            {verCamion &&
                                                <Truck className="Truck mr-2" style={{ cursor: 'pointer' }}
                                                    onClick={() => abrirPesar(c.id)} />}
                                            {verLapiz &&
                                                <PencilFill className="mr-2 pencil" style={{ cursor: 'pointer' }}
                                                    onClick={() => abrirEditar(c.id)} />}
                                            {verPuerta &&
                                                <DoorClosed className="mr-2 trash" onClick={() => handleGateClick(c)} />}
                                            {verPapelera &&
                                                <Trash className="mr-2 trash" onClick={() => handleTrashClick(c)} />}
                                            {verArchivo && c.archivo &&
                                                <a href={c.archivo} target="_blank" rel="noopener noreferrer"
                                                    title="Ver archivo" className="mr-2">
                                                    <FileEarmarkText />
                                                </a>}
                                            {puedeSubirArchivo &&
                                                <Upload style={{ cursor: 'pointer' }}
                                                    title="Subir archivo"
                                                    onClick={() => elegirArchivo(c)} />}
                                        </td>}
                                </tr>
                            )})
                        }
                    </tbody>
                </Table>
            </Row>

            {puedeSubirArchivo &&
                <input
                    type="file"
                    ref={inputArchivo}
                    style={{ display: 'none' }}
                    onChange={subirArchivo} />}

            <Modal show={show} onHide={handleClose} backdrop="static" keyboard={ false }>
                <Modal.Header closeButton>
                    <Modal.Title>Borrar</Modal.Title>
                </Modal.Header>
                <Modal.Body>Está a punto de borrar la carga: <strong>{carga && carga.remolque}</strong></Modal.Body>
                <Modal.Footer>
                    <Button variant="danger" onClick={borrarCarga}>
                        Borrar
                    </Button>
                    <Button variant="warning" onClick={handleClose}>
                        Cancelar
                    </Button>
                </Modal.Footer>
            </Modal>

            <Modal show={showPuerta} onHide={null} backdrop="static" keyboard={ false }>
                <Modal.Header closeButton>
                    <Modal.Title>Asignar puerta de carga</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <h4>Matrícula {carga&&carga.matricula} </h4>
                    <Form>
                        <Form.Group controlId="Puerta">
                            <Form.Label>Puerta nº</Form.Label>
                            <Form.Control type="text"
                                        name='puerta'
                                        value={(carga && carga.puerta) || ''}
                                        onChange={handleInputChange}
                                        />
                        </Form.Group>
                    </Form>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="danger" onClick={guardarPuerta}>
                        Guardar
                    </Button>
                    <Button variant="warning" onClick={handleClosePuerta}>
                        Cancelar
                    </Button>
                </Modal.Footer>

            </Modal>
            {esAdminOficina &&
                <CargasNuevaModal show={showNueva}
                                onHide={() => setShowNueva(false)}
                                onCreada={actualiza_lista} />}
            <CargaPesar
                show={showPesar}
                handleClose={() => setShowPesar(false)}
                cargaId={cargaSel}
                onActualizada={actualiza_lista}
                esAdminOficina={esAdminOficina}
            />
            {esAdminOficina &&
                <CargaEditar
                    show={showEditar}
                    handleClose={() => setShowEditar(false)}
                    cargaId={cargaEditarSel}
                    onActualizada={actualiza_lista}
                />}
        </Container>
    )
}

export default CargasLista;