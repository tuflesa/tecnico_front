import React, { useState, useEffect } from 'react';
import axios from 'axios';
import moment from 'moment';
import { useCookies } from 'react-cookie';
import { Modal, Button, Form, Row, Col, Alert } from 'react-bootstrap';
import { BACKEND_SERVER } from '../../constantes';
import { SITUACIONES_PENDIENTES } from './cargas_carga_filtro';

// ids de Tipo_carga en la base de datos
const TIPOS_CARGA = [
    { id: 1, texto: 'Agencia' },
    { id: 2, texto: 'Cliente' },
    { id: 3, texto: 'Almacén' }
];

const textoError = (err) => {
    const data = err.response && err.response.data;
    if (!data) return 'No se ha podido guardar la carga.';
    if (typeof data === 'string') return data;
    return Object.entries(data)
        .map(([campo, msg]) => `${campo}: ${[].concat(msg).join(' ')}`)
        .join(' · ');
};

const CargasNuevaModal = ({ show, onHide, onCreada }) => {
    const [token] = useCookies(['tec-token']);
    const [user] = useCookies(['tec-user']);
    const perfil = user['tec-user'].perfil;

    const datosIniciales = () => ({
        empresa: perfil.empresa.id,
        matricula: '',
        remolque: '',
        cliente: '',
        destino: '',
        agencia: '',
        telefono: '',
        fecha_prevista: moment().format('YYYY-MM-DD'),
        tipo_carga: '',
        situacion: 1, // Previsto
        puerta: '',
        observaciones: '',
        documentacion_entregada: false,
        albaran_agencia: false
    });

    const [datos, setDatos] = useState(datosIniciales);
    const [archivo, setArchivo] = useState(null);
    const [agencias, setAgencias] = useState([]);
    const [empresas, setEmpresas] = useState([]);
    const [error, setError] = useState(null);
    const [enviando, setEnviando] = useState(false);

    const cabecera = { 'Authorization': `token ${token['tec-token']}` };

    // Cada vez que se abre: formulario limpio y listas actualizadas
    useEffect(() => {
        if (!show) return;
        setDatos(datosIniciales());
        setArchivo(null);
        setError(null);
        axios.get(BACKEND_SERVER + '/api/cargas/agencia/', { headers: cabecera })
            .then(res => setAgencias(res.data))
            .catch(err => console.log(err));
        axios.get(BACKEND_SERVER + '/api/estructura/empresa/', { headers: cabecera })
            .then(res => setEmpresas(res.data))
            .catch(err => console.log(err));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show]);

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;
        setDatos(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    const guardar = (event) => {
        event.preventDefault();
        const formData = new FormData();
        Object.entries(datos).forEach(([campo, valor]) => {
            if (typeof valor === 'boolean') formData.append(campo, valor);
            else if (valor !== '' && valor !== null) formData.append(campo, valor);
        });
        const completo = !!datos.matricula.trim() && !!datos.remolque.trim();
        formData.append('vehiculo_validado', completo);
        if (archivo) formData.append('archivo', archivo);

        setEnviando(true);
        setError(null);
        axios.post(BACKEND_SERVER + '/api/cargas/carga/', formData, {
            headers: { ...cabecera, 'Content-Type': 'multipart/form-data' }
        })
        .then(() => {
            setEnviando(false);
            onCreada && onCreada();
            onHide();
        })
        .catch(err => {
            console.log(err);
            setEnviando(false);
            setError(textoError(err));
        });
    };

    const empresaBloqueada = perfil.nivel_acceso && perfil.nivel_acceso.nombre === 'local';

    return (
        <Modal show={show} onHide={onHide} backdrop="static" keyboard={false} size="lg">
            <Form onSubmit={guardar}>
                <Modal.Header closeButton>
                    <Modal.Title>Nueva carga</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {error && <Alert variant="danger">{error}</Alert>}
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="nc_empresa">
                                <Form.Label>Empresa</Form.Label>
                                <Form.Control as="select" name="empresa" value={datos.empresa}
                                              onChange={handleChange} disabled={empresaBloqueada} required>
                                    {empresas.map(e => (
                                        <option key={e.id} value={e.id}>{e.nombre}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="nc_fecha_prevista">
                                <Form.Label>Fecha prevista</Form.Label>
                                <Form.Control type="date" name="fecha_prevista"
                                              value={datos.fecha_prevista} onChange={handleChange} required />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="nc_remolque">
                                <Form.Label>Remolque *</Form.Label>
                                <Form.Control type="text" name="remolque" maxLength={20}
                                              value={datos.remolque} onChange={handleChange} required />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="nc_matricula">
                                <Form.Label>Matrícula</Form.Label>
                                <Form.Control type="text" name="matricula" maxLength={20}
                                              value={datos.matricula} onChange={handleChange} />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="nc_cliente">
                                <Form.Label>Cliente</Form.Label>
                                <Form.Control type="text" name="cliente" maxLength={50}
                                              value={datos.cliente} onChange={handleChange} />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="nc_destino">
                                <Form.Label>Destino</Form.Label>
                                <Form.Control type="text" name="destino" maxLength={50}
                                              value={datos.destino} onChange={handleChange} />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group controlId="nc_agencia">
                                <Form.Label>Agencia</Form.Label>
                                <Form.Control as="select" name="agencia" value={datos.agencia}
                                              onChange={handleChange}>
                                    <option value="">-------</option>
                                    {agencias.map(a => (
                                        <option key={a.id} value={a.id}>{a.nombre}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="nc_telefono">
                                <Form.Label>Teléfono</Form.Label>
                                <Form.Control type="text" name="telefono" maxLength={20}
                                              value={datos.telefono} onChange={handleChange} />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={4}>
                            <Form.Group controlId="nc_tipo_carga">
                                <Form.Label>Tipo de carga</Form.Label>
                                <Form.Control as="select" name="tipo_carga" value={datos.tipo_carga}
                                              onChange={handleChange}>
                                    <option value="">-------</option>
                                    {TIPOS_CARGA.map(t => (
                                        <option key={t.id} value={t.id}>{t.texto}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group controlId="nc_situacion">
                                <Form.Label>Situación</Form.Label>
                                <Form.Control as="select" name="situacion" value={datos.situacion}
                                              onChange={handleChange}>
                                    {SITUACIONES_PENDIENTES.map(s => (
                                        <option key={s.valor} value={s.valor}>{s.texto}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>
                        <Col md={4}>
                            <Form.Group controlId="nc_puerta">
                                <Form.Label>Puerta nº</Form.Label>
                                <Form.Control type="number" min="0" name="puerta"
                                              value={datos.puerta} onChange={handleChange} />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Form.Group controlId="nc_observaciones">
                        <Form.Label>Observaciones</Form.Label>
                        <Form.Control as="textarea" rows={2} name="observaciones" maxLength={300}
                                      value={datos.observaciones} onChange={handleChange} />
                    </Form.Group>
                    <Row>
                        <Col md={6}>
                            <Form.Check type="checkbox" id="nc_doc" name="documentacion_entregada"
                                        label="Documentación entregada"
                                        checked={datos.documentacion_entregada} onChange={handleChange} />
                            <Form.Check type="checkbox" id="nc_albaran" name="albaran_agencia"
                                        label="Albarán de agencia"
                                        checked={datos.albaran_agencia} onChange={handleChange} />
                        </Col>
                        <Col md={6}>
                            <Form.Group controlId="nc_archivo">
                                <Form.Label>Archivo</Form.Label>
                                <Form.Control type="file"
                                              onChange={e => setArchivo(e.target.files[0] || null)} />
                            </Form.Group>
                        </Col>
                    </Row>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="primary" type="submit" disabled={enviando}>
                        {enviando ? 'Guardando...' : 'Guardar'}
                    </Button>
                    <Button variant="warning" onClick={onHide} disabled={enviando}>
                        Cancelar
                    </Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

export default CargasNuevaModal;