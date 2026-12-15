import React, { useState, useEffect } from 'react';
import { Modal, Row, Col, Form, Button, Alert } from 'react-bootstrap';
import axios from 'axios';
import { useCookies } from 'react-cookie';
import { BACKEND_SERVER } from '../../constantes';

// parecido a carga_camión pero este es el del lápiz de oficinas con más campos habilitados y de momento no se pesa

const datosIniciales = {
    id: null,
    empresa: '',
    cliente: '',
    matricula: '',
    remolque: '',
    agencia: '',
    telefono: '',
    destino: '',
    fecha_entrada: '',
    hora_entrada: '',
    tara: '',
    bruto: '',
    fecha_salida: '',
    observaciones: '',
    documento_carga: false,
    situacion: '',
};

const textoError = (err) => {
    const data = err.response && err.response.data;
    if (!data) return 'No se ha podido guardar la carga.';
    if (typeof data === 'string') return data;
    return Object.entries(data)
        .map(([campo, msg]) => `${campo}: ${[].concat(msg).join(' ')}`)
        .join(' · ');
};

const pad = (n) => String(n).padStart(2, '0');

const SITUACION_NA = 2; // N.A.
const SITUACION_PEND_DOCUMENTACION = 4; // Pendiente Documentación
const PARA_CARGAR = 3; //OK
const PREVISTO = 1; //PREVISTO SIN TARA

const urlArchivo = (ruta) => /^https?:\/\//.test(ruta) ? ruta : BACKEND_SERVER + ruta;

const CargaEditar = ({ show, handleClose, cargaId, onActualizada }) => {
    const [token] = useCookies(['tec-token']);
    const [empresas, setEmpresas] = useState([]);
    const [agencias, setAgencias] = useState([]);
    const [situaciones, setSituaciones] = useState([]);
    const [datos, setDatos] = useState(datosIniciales);
    const [error, setError] = useState(null);
    const [original, setOriginal] = useState({ tara: '', bruto: '', situacion: '' });

    const [archivoUrl, setArchivoUrl] = useState(null);
    const [situaciones_finales, setSituaciones_finales] = useState(null);

    const headers = { 'Authorization': `token ${token['tec-token']}` };

    // Listas de empresas y agencias y situaciones (una sola vez)
    useEffect(() => {
        axios.get(BACKEND_SERVER + '/api/estructura/empresa/', { headers })
        .then(res => setEmpresas(res.data))
        .catch(err => console.log(err));

        axios.get(BACKEND_SERVER + '/api/cargas/agencia/', { headers })
        .then(res => setAgencias(res.data))
        .catch(err => console.log(err));

        axios.get(BACKEND_SERVER + '/api/cargas/situacion/', { headers })
        .then(res => setSituaciones(res.data))
        .catch(err => console.log(err));

        axios.get(BACKEND_SERVER + '/api/cargas/situacion/?estado=2', { headers })
        .then(res => setSituaciones_finales(res.data))
        .catch(err => console.log(err));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    // Datos de la carga: se cargan cada vez que se abre el modal
    useEffect(() => {
        if (!show || !cargaId) return;
        setDatos(datosIniciales);   // evita ver un instante los datos de la carga anterior
        setArchivoUrl(null);
        setError(null);
        axios.get(BACKEND_SERVER + `/api/cargas/carga/${cargaId}`, { headers })
        .then(res => {
            const d = res.data;
            setDatos({
                id: d.id,
                empresa: d.empresa ?? '',
                cliente: d.cliente ?? '',
                matricula: d.matricula ?? '',
                remolque: d.remolque ?? '',
                agencia: d.agencia ?? '',
                telefono: d.telefono ?? '',
                destino: d.destino ?? '',
                fecha_entrada: d.fecha_entrada ?? '',
                hora_entrada: d.hora_entrada ?? '',
                tara: Number.isInteger(parseInt(d.tara)) ? d.tara : '',
                bruto: Number.isInteger(parseInt(d.bruto)) ? d.bruto : '',
                fecha_salida: d.fecha_salida ?? '',
                observaciones: d.observaciones ?? '',
                documento_carga: d.archivo ? true : false,
                situacion:d.situacion?d.situacion:'',
            });
            setOriginal({
                tara: Number.isInteger(parseInt(d.tara)) ? d.tara : '',
                bruto: Number.isInteger(parseInt(d.bruto)) ? d.bruto : '',
                situacion: d.situacion ?? ''
            });
            setArchivoUrl(d.archivo ? urlArchivo(d.archivo) : null);
        })
        .catch(err => console.log(err));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, cargaId, token]);

    const handleInputChange = (event) => {
        setDatos({
            ...datos,
            [event.target.name]: event.target.value
        });
    };

    const actualizarDatos = (event) => {
        event.preventDefault();
        setError(null);

        const ahora = new Date();
        const fechaHoy = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}`;
        const horaAhora = `${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`;

        const vehiculoCompleto = !!String(datos.matricula).trim() && !!String(datos.remolque).trim();

        const taraNueva = datos.tara !== '' && original.tara === '';
        const brutoNuevo = datos.bruto !== '' && original.bruto === '';

        const idsFinales = situaciones_finales.map(s => s.id);
        const situacionCambiada = datos.situacion !== '' && String(datos.situacion) !== String(original.situacion);
        const yaFinal = idsFinales.includes(parseInt(original.situacion));

        const cambios = {
            empresa: datos.empresa,
            cliente: datos.cliente,
            matricula: datos.matricula,
            remolque: datos.remolque,
            telefono: datos.telefono,
            agencia: datos.agencia ? datos.agencia : null,
            destino: datos.destino,
            fecha_entrada: datos.fecha_entrada || (taraNueva ? fechaHoy : null),
            hora_entrada: datos.hora_entrada || (taraNueva ? horaAhora : null),
            tara: datos.tara !== '' ? datos.tara : null,
            bruto: datos.bruto !== '' ? datos.bruto : null,
            fecha_salida: datos.fecha_salida || (brutoNuevo ? ahora.toISOString() : null),
            observaciones: datos.observaciones,
            vehiculo_validado: vehiculoCompleto,
            situacion: datos.situacion,
        };

        if (situacionCambiada) {
            // Elegida a mano, manda sobre la lógica automática
            cambios.situacion = parseInt(datos.situacion);
            // Estado Terminados (Terminado, Forzado) ponemos fecha de salida = ahora
            if (idsFinales.includes(cambios.situacion)) {
                cambios.fecha_salida = ahora.toISOString();
            }
            else if (cambios.situacion === PREVISTO || cambios.situacion === SITUACION_NA || cambios.situacion === PARA_CARGAR) {
                // Si volvemos a elegir una situación distinta a terminado o formazado, se borra la fecha de salida
                cambios.fecha_salida = null;
                if (cambios.situacion === SITUACION_NA || cambios.situacion === PARA_CARGAR) {
                    // Si venía de Terminado/Forzado vuelve a entrar ahora, así que nueva fecha y hora de entrada.
                    // Si no, se conserva la que ya tenía y se rellena solo si estaba vacía
                    cambios.fecha_entrada = yaFinal ? fechaHoy : (datos.fecha_entrada || fechaHoy);
                    cambios.hora_entrada  = yaFinal ? horaAhora : (datos.hora_entrada  || horaAhora);
                }
                if (cambios.situacion === PREVISTO) {
                    // Si tenemos previsto tanto la fecha de entrada como la de salida debe de ser null
                    cambios.fecha_entrada = null;
                    cambios.hora_entrada  = null;
                    cambios.tara = null;
                };
            }
        }
        else if (yaFinal) {
            // Ya estaba terminada y no se ha tocado, se deja igual
        }
        // Si se apuntan tara y bruto a la vez, manda el bruto (el paso más avanzado)
        else if (taraNueva && datos.documento_carga === true && cambios.matricula && cambios.remolque) cambios.situacion = PARA_CARGAR;
        else if (brutoNuevo && cambios.tara && cambios.matricula && cambios.remolque && datos.documento_carga) cambios.situacion = SITUACION_PEND_DOCUMENTACION;
        else if (cambios.bruto && cambios.tara && cambios.matricula && cambios.remolque && datos.documento_carga) cambios.situacion = SITUACION_PEND_DOCUMENTACION;
        else if (cambios.tara && cambios.matricula && cambios.remolque && !cambios.bruto && datos.documento_carga) cambios.situacion = PARA_CARGAR;
        else if (taraNueva && cambios.matricula && cambios.remolque) cambios.situacion = SITUACION_NA;
        else if (cambios.tara && cambios.matricula && cambios.remolque && !cambios.bruto) cambios.situacion = SITUACION_NA;
        else if (!cambios.tara) cambios.situacion = PREVISTO;

        axios.put(BACKEND_SERVER + `/api/cargas/carga/${datos.id}/`, cambios, { headers })
        .then(() => {
            if (onActualizada) onActualizada();
            handleClose();
        })
        .catch(err => {
            console.log(err);
            setError(textoError(err));
        });
    };

    const neto = parseInt(datos.bruto) > parseInt(datos.tara)
        ? datos.bruto - datos.tara
        : '';

    return (
        <Modal show={show} onHide={handleClose} size="lg" centered backdrop="static">
            <Modal.Header closeButton>
                <Modal.Title as="h5">Editar carga</Modal.Title>
            </Modal.Header>

            <Modal.Body>
                {error && <Alert variant="danger">{error}</Alert>}
                <Form id="form-editar-carga-oficina" onSubmit={actualizarDatos}>

                    {/* --- Datos generales --- */}
                    <h6 className="text-muted mb-3">Datos generales</h6>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="ce_empresa">
                                <Form.Label>Empresa</Form.Label>
                                <Form.Control as="select" name="empresa"
                                    value={datos.empresa} onChange={handleInputChange}>
                                    {empresas.map(empresa => (
                                        <option key={empresa.id} value={empresa.id}>{empresa.nombre}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="ce_cliente">
                                <Form.Label>Cliente</Form.Label>
                                <Form.Control type="text" name="cliente" maxLength={50}
                                    value={datos.cliente} onChange={handleInputChange}
                                    placeholder="Cliente" />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="ce_agencia">
                                <Form.Label>Agencia</Form.Label>
                                <Form.Control as="select" name="agencia"
                                    value={datos.agencia} onChange={handleInputChange}>
                                    <option value="">-------</option>
                                    {agencias.map(agencia => (
                                        <option key={agencia.id} value={agencia.id}>{agencia.nombre}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="ce_destino">
                                <Form.Label>Destino</Form.Label>
                                <Form.Control type="text" name="destino" maxLength={50}
                                    value={datos.destino} onChange={handleInputChange}
                                    placeholder="Destino" />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="ce_telefono">
                                <Form.Label>Teléfono</Form.Label>
                                <Form.Control type="text" name="telefono" maxLength={20}
                                    value={datos.telefono} onChange={handleInputChange}
                                    placeholder="Teléfono" />
                            </Form.Group>
                        </Col>
                    </Row>

                    <hr />

                    {/* --- Vehículo --- */}
                    <h6 className="text-muted mb-3">Vehículo</h6>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="ce_matricula">
                                <Form.Label>Matrícula</Form.Label>
                                <Form.Control type="text" name="matricula" maxLength={20}
                                    value={datos.matricula} onChange={handleInputChange}
                                    placeholder="Matrícula" />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="ce_remolque">
                                <Form.Label>Remolque</Form.Label>
                                <Form.Control type="text" name="remolque" maxLength={20}
                                    value={datos.remolque} onChange={handleInputChange}
                                    placeholder="Remolque"/>
                            </Form.Group>
                        </Col>
                    </Row>

                    <hr />

                    {/* --- Entrada --- */}
                    <h6 className="text-muted mb-3">Entrada</h6>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="ce_fecha_entrada">
                                <Form.Label>Fecha entrada</Form.Label>
                                <Form.Control type="date" name="fecha_entrada"
                                    value={datos.fecha_entrada} readOnly />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="ce_hora_entrada">
                                <Form.Label>Hora entrada</Form.Label>
                                <Form.Control type="text" name="hora_entrada"
                                    value={datos.hora_entrada ? datos.hora_entrada.slice(0, 5) : ''} readOnly />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="fecha_salida">
                                <Form.Label>Fecha salida</Form.Label>
                                <Form.Control type="date" name="fecha_salida"
                                    value={datos.fecha_salida ? datos.fecha_salida.slice(0, 10) : ''}
                                    readOnly />
                            </Form.Group>
                        </Col>
                        <Col>
                            <Form.Group controlId="hora_salida">
                                <Form.Label>Hora salida</Form.Label>
                                <Form.Control type="text" name="hora_salida"
                                    value={datos.fecha_salida ? datos.fecha_salida.slice(11, 16) : ''}
                                    readOnly />
                            </Form.Group>
                        </Col>
                    </Row>

                    <hr />

                    {/* --- Pesos --- */}
                    <h6 className="text-muted mb-3">Pesos (kg)</h6>
                    <Row>
                        <Col md={4}>
                            <Form.Group controlId="ce_tara">
                                <Form.Label>Tara</Form.Label>
                                <Form.Control type="text" name="tara"
                                    value={datos.tara} onChange={handleInputChange}
                                    placeholder="Tara" />
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group controlId="ce_bruto">
                                <Form.Label>Bruto</Form.Label>
                                <Form.Control type="text" name="bruto"
                                    value={datos.bruto} onChange={handleInputChange}
                                    placeholder="Bruto" />
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group controlId="ce_neto">
                                <Form.Label>Neto</Form.Label>
                                <Form.Control type="text" value={neto} placeholder="Neto" disabled />
                            </Form.Group>
                        </Col>
                    </Row>

                    <hr />
                    <hr />
                    {/* --- Documento de carga --- */}
                    <h6 className="text-muted mb-3">Documento de carga</h6>
                    {archivoUrl ? (
                        <p>
                            <span className="text-success mr-2">Archivo subido</span>
                            <Button variant="outline-primary" size="sm"
                                href={archivoUrl} target="_blank" rel="noopener noreferrer">
                                Ver archivo
                            </Button>
                        </p>
                    ) : (
                        <p className="text-muted">No hay archivo subido</p>
                    )}

                    <hr />
                    {/* --- Desplegable de situaciones --- */}
                    <Col md={6}>
                        <Form.Group controlId="ce_situacion">
                            <Form.Label>Situación</Form.Label>
                            <Form.Control as="select" name="situacion"
                                value={datos.situacion} onChange={handleInputChange}>
                                {situaciones.map(s => (
                                    <option key={s.id} value={s.id}>{s.nombre_situacion}</option>
                                ))}
                            </Form.Control>
                        </Form.Group>
                    </Col>

                    {/* --- Observaciones --- */}
                    <Form.Group controlId="ce_observaciones">
                        <Form.Label>Observaciones</Form.Label>
                        <Form.Control as="textarea" rows={2} name="observaciones" maxLength={300}
                            value={datos.observaciones} onChange={handleInputChange}
                            placeholder="Observaciones" />
                    </Form.Group>
                </Form>
            </Modal.Body>

            <Modal.Footer>
                <Button variant="warning" onClick={handleClose}>Cancelar</Button>
                <Button variant="info" type="submit" form="form-editar-carga-oficina">Actualizar</Button>
            </Modal.Footer>
        </Modal>
    );
};

export default CargaEditar;