import React, { useState, useEffect } from 'react';
import axios from 'axios';
import moment from 'moment';
import { useCookies } from 'react-cookie';
import { Container, Row, Col, Form } from 'react-bootstrap';
import { BACKEND_SERVER } from '../../constantes';

// Cambiamos los nombre para comparar sin tildes ni mayusculas
export const SITUACION = {
    PREVISTO: 'previsto',
    NA: 'n.a.',
    OK: 'ok',
    ENTREGA: 'pendiente documentacion',
    TERMINADO: 'terminado',
    FORZADO: 'forzado',
};

export const ID_SITUACION_ENTREGA = 4;   // "Pendiente Documentación", lo hacemos separado para quitar esta situación de Báscula y Almacén

export const SITUACIONES_PENDIENTES = [
    { valor: 1, texto: 'Previsto' },
    { valor: 2, texto: 'N.A.' },
    { valor: 3, texto: 'OK' },
    { valor: 4, texto: 'Pendiente documentación' }
];

export const normaliza = (texto) =>
    String(texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

const CargasFiltro = ({ actualizaFiltro, esOficina, esAdminOficina, ordenSituacion  }) => {
    const hoy = new Date();
    const [token] = useCookies(['tec-token']);
    const [user] = useCookies(['tec-user']);
    const [datos, setDatos] = useState({
        empresa: user['tec-user'].perfil.empresa.id,
        estado: esOficina ? 'Todos' : 'Pendientes',
        fecha: moment(hoy).format('YYYY-MM-DD'),
        situacion: ''
    });
    const [empresas, setEmpresas] = useState([]);

    useEffect(() => {
        axios.get(BACKEND_SERVER + '/api/estructura/empresa/', {
            headers: { 'Authorization': `token ${token['tec-token']}` }
        })
        .then(res => setEmpresas(res.data))
        .catch(err => console.log(err));
    }, [token]);

    useEffect(() => {
        const params = new URLSearchParams({
            empresa: datos.empresa,
            estado: datos.estado.toLowerCase(),
            fecha: datos.fecha
        });
        if (datos.situacion) {
            params.append('situacion', datos.situacion);
        } else if (!esAdminOficina) {
            // Báscula y Almacén: por defecto no ven "Pendiente Documentación"
            params.append('excluir_situacion', ID_SITUACION_ENTREGA);
        }
        // Orden de situaciones según nuestra destreza
        if (ordenSituacion) params.append('orden_situacion', ordenSituacion);
        actualizaFiltro({ query: '?' + params.toString() });
    }, [datos, actualizaFiltro, esAdminOficina, ordenSituacion]);

    const handleInputChange = (event) => {
        const { name, value } = event.target;
        setDatos(prev => ({
            ...prev,
            [name]: value,
            ...(name === 'estado' ? { situacion: '' } : {})
        }));
    };

    const handleDisabled = () => user['tec-user'].perfil.nivel_acceso.nombre === 'local';

    const etiquetaFecha = {
        Pendientes: 'Pendientes hasta',
        Terminados: 'Fecha salida',
        Todos: 'Fecha'
    }[datos.estado];

    return (
        <Container>
            <Form>
                <Row>
                    <Col>
                        <Form.Group controlId="empresa">
                            <Form.Label>Empresa</Form.Label>
                            <Form.Control as="select" value={datos.empresa} name='empresa'
                                          onChange={handleInputChange} disabled={handleDisabled()}>
                                <option key={0} value={''}>-------</option>
                                {empresas && empresas.map(empresa => (
                                    <option key={empresa.id} value={empresa.id}>{empresa.nombre}</option>
                                ))}
                            </Form.Control>
                        </Form.Group>
                    </Col>
                    <Col>
                        <Form.Group controlId="estado">
                            <Form.Label>Estado</Form.Label>
                            <Form.Control as="select" value={datos.estado} name='estado'
                                          onChange={handleInputChange}>
                                {esOficina && <option value='Todos'>Todos</option>}
                                <option value='Pendientes'>Pendientes</option>
                                <option value='Terminados'>Terminados</option>
                            </Form.Control>
                        </Form.Group>
                    </Col>
                    <Col>
                        <Form.Group controlId="fecha">
                            <Form.Label>{etiquetaFecha}</Form.Label>
                            <Form.Control type="date" name='fecha' value={datos.fecha}
                                          onChange={handleInputChange} />
                        </Form.Group>
                    </Col>
                    {datos.estado !== 'Terminados' &&
                        <Col>
                            <Form.Group controlId="situacion">
                                <Form.Label>Situación</Form.Label>
                                <Form.Control as="select" value={datos.situacion} name='situacion'
                                              onChange={handleInputChange}>
                                    <option value=''>Por defecto</option>
                                    {SITUACIONES_PENDIENTES.map(s => (
                                        <option key={s.valor} value={s.valor}>{s.texto}</option>
                                    ))}
                                </Form.Control>
                            </Form.Group>
                        </Col>}
                </Row>
            </Form>
        </Container>
    );
};

export default CargasFiltro;