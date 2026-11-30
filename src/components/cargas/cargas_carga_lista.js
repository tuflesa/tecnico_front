import React , { useEffect, useState, useRef, useCallback } from 'react';
import axios from 'axios';
import { useCookies } from 'react-cookie';
import { BACKEND_SERVER } from '../../constantes';
import { Container, Row, Table, Modal, Button, Form, Badge } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { Trash, PencilFill, Truck, DoorClosed, Upload, FileEarmarkText } from 'react-bootstrap-icons';
import CargasFiltro, { normaliza } from './cargas_carga_filtro';
import useInterval from '../utilidades/use_interval';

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

// El serializer ya devuelve las fechas formateadas (dd-mm-aaaa y hh:mm)
const formatoFecha = (valor) => valor || '';
const formatoFechaHora = (valor) => valor || '';
const formatoHora = (valor) => valor || '';

const ORDEN_SITUACION = { //la ordenadción que hemos previsto según nuestra destreza
    bascula:   [1, 2, 3, 4, 5],   // Previsto, N.A., OK
    almacen:   [3, 2, 1, 4, 5],   // OK, N.A., Previsto
    oficina:   [4, 2, 3, 1, 5],   // Pend. Documentación, N.A., OK, (Previsto), Terminado
    oficina_2: [4, 2, 3, 1, 5]    // igual que Oficina, pero no verá los Terminados como predeterminado
};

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

    // Si el usuario tiene varias destrezas, manda la primera de esta lista
    const destrezaOrden = ['oficina', 'oficina_2', 'almacen', 'bascula'].find(d => destrezas.includes(d));
    const ordenSituacion = destrezaOrden ? ORDEN_SITUACION[destrezaOrden].join(',') : '';

    const actualiza_lista = useCallback(() => {
        filtro && axios.get(BACKEND_SERVER + '/api/cargas/lista/' + filtro.query, {
            headers: { 'Authorization': `token ${token['tec-token']}` }
        })
        .then(res => setCargas(res.data))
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
        axios.patch(BACKEND_SERVER + `/api/cargas/carga/${c.id}/`,
            { [campo]: nuevoValor },
            {
            headers: {
                'Authorization': `token ${token['tec-token']}`
              }
            })
            .then(() => actualizarCarga(c.id, { [campo]: nuevoValor }))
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

        axios.patch(BACKEND_SERVER + `/api/cargas/carga/${c.id}/`, formData, {
            headers: {
                'Authorization': `token ${token['tec-token']}`,
                'Content-Type': 'multipart/form-data'
              }
            })
            .then(res => actualizarCarga(c.id, { archivo: res.data.archivo }))
            .catch(err => {console.log(err);})

        event.target.value = '';
    }

    const cargasMostradas = cargas || [];

    return (
        <Container fluid>
            <Row className="justify-content-center">
                    <CargasFiltro actualizaFiltro={actualizaFiltro}
                        esOficina={esOficina}
                        esAdminOficina={esAdminOficina}
                        ordenSituacion={ordenSituacion} />
            </Row>
            <Row>
                <h5>Lista de cargas</h5>
                <Table striped bordered hover size="sm" responsive>
                    <thead>
                        <tr>
                            <th>Fecha prevista</th>
                            <th>Cliente</th>
                            <th>Matrícula</th>
                            <th>Destino</th>
                            <th>Agencia</th>
                            <th>Fecha entrada</th>
                            <th>Hora entrada</th>
                            <th>Tara</th>
                            <th>Fecha salida</th>
                            <th>Bruto</th>
                            <th>Peso</th>
                            <th>Puerta</th>
                            <th>Situación</th>
                            {verChecks && <th className="text-center">Doc. entregada</th>}
                            {verChecks && <th className="text-center">Albarán agencia</th>}
                            {verArchivo && <th className="text-center">Archivo</th>}
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        {cargasMostradas.map( c => {
                            const peso = parseInt(c.bruto)>parseInt(c.tara) ? c.bruto - c.tara : null;
                            return (
                                <tr key={c.id}>
                                    <td>{formatoFecha(c.fecha_prevista)}</td>
                                    <td>{c.cliente}</td>
                                    <td>
                                        {matriculaEsBoton ?
                                            <Button variant="link" size="sm" className="p-0"
                                                    onClick={() => handleMatriculaClick(c)}>
                                                {c.matricula}
                                            </Button> :
                                            c.matricula}
                                    </td>
                                    <td>{c.destino}</td>
                                    <td>{c.agencia && c.agencia.nombre}</td>
                                    <td>{formatoFecha(c.fecha_entrada)}</td>
                                    <td>{formatoHora(c.hora_entrada)}</td>
                                    <td>{c.tara}</td>
                                    <td>{formatoFechaHora(c.fecha_salida)}</td>
                                    <td>{c.bruto}</td>
                                    <td>{peso}</td>
                                    <td>{c.puerta}</td>
                                    <td>
                                        {c.situacion &&
                                            <Badge style={{ backgroundColor: c.situacion.color, color: '#fff' }}>
                                                {c.situacion.nombre_situacion}
                                            </Badge>}
                                    </td>
                                    {verChecks &&
                                        <td className="text-center">
                                            <Form.Check
                                                type="checkbox"
                                                checked={!!c.documentacion_entregada}
                                                onChange={() => cambiarCheck(c, 'documentacion_entregada')} />
                                        </td>}
                                    {verChecks &&
                                        <td className="text-center">
                                            <Form.Check
                                                type="checkbox"
                                                checked={!!c.albaran_agencia}
                                                onChange={() => cambiarCheck(c, 'albaran_agencia')} />
                                        </td>}
                                    {verArchivo &&
                                        <td className="text-center">
                                            {c.archivo &&
                                                <a href={c.archivo} target="_blank" rel="noopener noreferrer"
                                                   title="Ver archivo" className="mr-2">
                                                    <FileEarmarkText />
                                                </a>}
                                            {puedeSubirArchivo &&
                                                <Upload style={{ cursor: 'pointer' }}
                                                        title="Subir archivo"
                                                        onClick={() => elegirArchivo(c)} />}
                                        </td>}
                                    <td>
                                        <Link to={`/cargas/detalle/${c.id}`}>
                                            <Truck className="mr-2 pencil"/>
                                        </Link>
                                        <Link to={`/cargas/editar/${c.id}`}>
                                            <PencilFill className="mr-2 pencil"/>
                                        </Link>
                                        <DoorClosed className="trash" onClick={event => {handleGateClick(c)}} />
                                        <Trash className="trash" onClick={event => {handleTrashClick(c)}} />
                                    </td>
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
        </Container>
    )
}

export default CargasLista;