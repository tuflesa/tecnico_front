import React, { useState, useEffect } from 'react';
import { Modal, Row, Col, Form, Button, Alert } from 'react-bootstrap';
import axios from 'axios';
import { useCookies } from 'react-cookie';
import { BACKEND_SERVER } from '../../constantes';
import { exit } from 'process';

const datosIniciales = {
    id: null,
    empresa: '',
    cliente:'',
    matricula: '',
    remolque: '',
    agencia: '',
    telefono: '',
    fecha_entrada: '',
    hora_entrada: '',
    tara: '',
    destino: '',
    bruto: '',
    fecha_salida: '',
    observaciones: '',
    fecha_salida: '',
    vehiculo_validado: false,
    documento_carga: false,
};
const pad = (n) => String(n).padStart(2, '0');

const PREVISTO = 1; // Previsto
const SITUACION_NA = 2; // N.A.
const PARA_CARGAR = 3; //OK
const SITUACION_PEND_DOCUMENTACION = 4; // Pendiente Documentación

const CargaPesar = ({ show, handleClose, cargaId, onActualizada, esAdminOficina }) => {
    const [token] = useCookies(['tec-token']);
    const [empresas, setEmpresas] = useState([]);
    const [agencias, setAgencias] = useState([]);
    const [datos, setDatos] = useState(datosIniciales);

    const headers = { 'Authorization': `token ${token['tec-token']}` };
    const [original, setOriginal] = useState({ tara: '', bruto: '' });

    const vehiculoBloqueado = datos.vehiculo_validado && !esAdminOficina;

    // Listas de empresas y agencias (una sola vez)
    useEffect(() => {
        axios.get(BACKEND_SERVER + '/api/estructura/empresa/', { headers })
        .then(res => setEmpresas(res.data))
        .catch(err => console.log(err));

        axios.get(BACKEND_SERVER + '/api/cargas/agencia/', { headers })
        .then(res => setAgencias(res.data))
        .catch(err => console.log(err));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    // Datos de la carga: se cargan cada vez que se abre el modal
    useEffect(() => {
        if (!show || !cargaId) return;
        axios.get(BACKEND_SERVER + `/api/cargas/carga/${cargaId}`, { headers })
        .then(res => {
            const d = res.data;
            console.log('RECIBIMOS EN RES.DATA',res.data);
            setDatos({
                id: d.id,
                empresa: d.empresa ?? '',
                matricula: d.matricula ?? '',
                remolque: d.remolque ?? '',
                agencia: d.agencia ?? '',
                telefono: d.telefono ?? '',
                fecha_entrada: d.fecha_entrada ?? '',
                hora_entrada: d.hora_entrada ?? '',
                tara: Number.isInteger(parseInt(d.tara)) ? d.tara : '',
                destino: d.destino ?? '',
                bruto: Number.isInteger(parseInt(d.bruto)) ? d.bruto : '',
                neto: Number.isInteger(parseInt(d.bruto)) ? d.bruto - d.tara : '',
                fecha_salida: d.fecha_salida ?? '',
                cliente: d.cliente ?? '',
                observaciones: d.observaciones ?? '',
                vehiculo_validado: !!d.vehiculo_validado,
                documento_carga: d.archivo? true: false,
            });
            setOriginal({
                tara: Number.isInteger(parseInt(d.tara)) ? d.tara : '',
                bruto: Number.isInteger(parseInt(d.bruto)) ? d.bruto : ''
            });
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

        const ahora = new Date();
        const fechaHoy = `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}`;
        const horaAhora = `${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`;

        const taraNueva = datos.tara !== '' && original.tara === '';
        const brutoNuevo = datos.bruto !== '' && original.bruto === '';
        if (datos.bruto !== '' && parseInt(datos.bruto, 10) < parseInt(datos.tara, 10)) {
            alert('El peso bruto no puede ser menor que la tara.');
            return;
        }
        
        const cambios = {
            empresa: datos.empresa,
            matricula: datos.matricula,
            remolque: datos.remolque,
            telefono: datos.telefono,
            agencia: datos.agencia ? datos.agencia : null,
            fecha_entrada: datos.fecha_entrada || (taraNueva ? fechaHoy : null),
            hora_entrada: datos.hora_entrada || (taraNueva ? horaAhora : null),
            tara: datos.tara,
            destino: datos.destino,
            bruto: datos.bruto ? datos.bruto : null,
            neto: datos.neto ? datos.neto : null,
            fecha_salida: datos.fecha_salida || (brutoNuevo ? ahora.toISOString() : null),
            observaciones: datos.observaciones,
        };

        // Si se apuntan tara y bruto a la vez, manda el bruto (el paso más avanzado)
        // Cambios de estado según nuestros datos
        if (taraNueva && datos.documento_carga ===true && cambios.matricula && cambios.remolque) cambios.situacion = PARA_CARGAR;
        else if (brutoNuevo && cambios.tara && cambios.matricula && cambios.remolque && datos.documento_carga) cambios.situacion = SITUACION_PEND_DOCUMENTACION;
        else if (cambios.bruto && cambios.tara && cambios.matricula && cambios.remolque && datos.documento_carga) cambios.situacion = SITUACION_PEND_DOCUMENTACION;
        else if (cambios.tara && cambios.matricula && cambios.remolque && !cambios.bruto && datos.documento_carga) cambios.situacion = PARA_CARGAR;
        else if (taraNueva && cambios.matricula && cambios.remolque) cambios.situacion = SITUACION_NA;
        else if (cambios.tara && cambios.matricula && cambios.remolque && !cambios.bruto) cambios.situacion = SITUACION_NA;

        axios.put(BACKEND_SERVER + `/api/cargas/carga/${datos.id}/`, cambios, { headers })
        .then(() => {
            if (onActualizada) onActualizada();
            handleClose();
        })
        .catch(err => console.log(err));
    };

    return (
        <Modal show={show} onHide={handleClose} size="lg" centered backdrop="static">
            <Modal.Header closeButton>
                <Modal.Title as="h5">Pesar carga</Modal.Title>
            </Modal.Header>

            <Modal.Body>
                <Form id="form-editar-carga" onSubmit={actualizarDatos}>

                    {/* --- Datos generales (bloqueados) --- */}
                    <h6 className="text-muted mb-3">Datos generales</h6>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="empresa">
                                <Form.Label>Empresa</Form.Label>
                                <Form.Control as="select" name="empresa"
                                    value={datos.empresa} onChange={handleInputChange} disabled>
                                    {empresas.map(empresa => (
                                        <option key={empresa.id} value={empresa.id}>{empresa.nombre}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="cliente">
                                <Form.Label>Cliente</Form.Label>
                                <Form.Control type="text" name="cliente"
                                    value={datos.cliente} onChange={handleInputChange}
                                    placeholder="Cliente" disabled />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="agencia">
                                <Form.Label>Agencia</Form.Label>
                                <Form.Control as="select" name="agencia"
                                    value={datos.agencia} onChange={handleInputChange} disabled>
                                    <option value="">-------</option>
                                    {agencias.map(agencia => (
                                        <option key={agencia.id} value={agencia.id}>{agencia.nombre}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="destino">
                                <Form.Label>Destino</Form.Label>
                                <Form.Control type="text" name="destino"
                                    value={datos.destino} onChange={handleInputChange}
                                    placeholder="Destino" disabled />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="telefono">
                                <Form.Label>Teléfono</Form.Label>
                                <Form.Control type="text" name="telefono"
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
                            <Form.Group controlId="matricula">
                                <Form.Label>Matrícula</Form.Label>
                                <Form.Control type="text" name="matricula"
                                    value={datos.matricula} onChange={handleInputChange}
                                    placeholder="Matrícula" disabled={vehiculoBloqueado}/>
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="remolque">
                                <Form.Label>Remolque</Form.Label>
                                <Form.Control type="text" name="remolque"
                                    value={datos.remolque} onChange={handleInputChange}
                                    placeholder="Remolque" required disabled={vehiculoBloqueado} />
                            </Form.Group>
                        </Col>
                    </Row>

                    <hr />

                    {/* --- Entrada y Salida --- */}
                    <h6 className="text-muted mb-3">Entrada y Salida</h6>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="fecha_entrada">
                                <Form.Label>Fecha entrada</Form.Label>
                                <Form.Control type="date" name="fecha_entrada"
                                    value={datos.fecha_entrada} readOnly />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="hora_entrada">
                                <Form.Label>Hora entrada</Form.Label>
                                <Form.Control type="text" name="hora_entrada"
                                    value={datos.hora_entrada} readOnly />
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
                            <Form.Group controlId="tara">
                                <Form.Label>Tara</Form.Label>
                                <Form.Control type="text" name="tara"
                                    value={datos.tara} onChange={handleInputChange}
                                    placeholder="Tara" required />
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group controlId="bruto">
                                <Form.Label>Bruto</Form.Label>
                                <Form.Control type="text" name="bruto"
                                    value={datos.bruto} onChange={handleInputChange}
                                    placeholder="Bruto" />
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group controlId="neto">
                                <Form.Label>Neto</Form.Label>
                                <Form.Control type="text" value={datos.neto} placeholder="Neto" disabled />
                            </Form.Group>
                        </Col>
                    </Row>

                    <hr />

                    {/* --- Observaciones --- */}
                    <Form.Group controlId="observaciones">
                        <Form.Label>Observaciones</Form.Label>
                        <Form.Control as="textarea" rows={2} name="observaciones"
                            value={datos.observaciones} onChange={handleInputChange}
                            placeholder="Observaciones" />
                    </Form.Group>
                </Form>
            </Modal.Body>

            <Modal.Footer>
                <Button variant="warning" onClick={handleClose}>Cancelar</Button>
                <Button variant="info" type="submit" form="form-editar-carga">Guardar</Button>
            </Modal.Footer>
        </Modal>
    );
};

export default CargaPesar;