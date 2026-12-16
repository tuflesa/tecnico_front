import React from "react";
import axios from 'axios';
import { Container, Row, Col, Form} from 'react-bootstrap';
import { BACKEND_SERVER } from '../../constantes';
import { useCookies } from 'react-cookie';
import { useState, useEffect } from 'react';
import TR_NavBar from './TR_NabBar';
import TR_ResumenTubos from './TR_ResumenTubos';

const TR_TubosPaquetes = () => {
    const [token] = useCookies(['tec-token']);
    const [user] = useCookies(['tec-user']);

    const [empresas, setEmpresas] = useState(null);
    const [empresa, setEmpresa] = useState(user['tec-user'].perfil.empresa.id);
    const [maquinas, setMaquinas] = useState(null);
    const [maquina, setMaquina] = useState(null);
    const [of, setOf] = useState(null);
    const [resumenTubos, setResumenTubos] = useState(null);

    useEffect(()=>{
         axios.get(BACKEND_SERVER + `/api/estructura/empresa`,{ 
            headers: {
                'Authorization': `token ${token['tec-token']}`
              }
        })
        .then( res => {
            // console.log(res.data);
            setEmpresas(res.data);
        })
        .catch( err => {
            console.log(err);
        });
    },[token]);

    useEffect(()=>{
        if(empresa){
            console.log('Cambio de empresa: ', empresa);
            axios.get(BACKEND_SERVER + `/api/trazabilidad/acumuladores/?zona__empresa__id=${empresa}`,{ 
                headers: {
                    'Authorization': `token ${token['tec-token']}`
                }
            })
            .then( res => {
                setMaquinas(
                    [...res.data].sort((a, b) => a.maquina_siglas.localeCompare(b.maquina_siglas))
                );
            })
            .catch( err => {
                console.log(err);
            });
        }
    },[empresa, token]);

    useEffect(()=>{
        if(maquinas){
            console.log('Cambio de maquina: ', maquina);
            const m = maquinas.find( m => m.id === parseInt(maquina));
            if(m && m.of_activa){
                setOf(m.of_activa);
            }
            else {
                setOf('');    
            }
        }
    },[maquina, maquinas]);

    useEffect(()=>{
        if (of){
            console.log('Cambio de OF: ', of);
            axios.get(BACKEND_SERVER + `/api/trazabilidad/tubosPaquetes/?of=${of}`,{ 
                headers: {
                    'Authorization': `token ${token['tec-token']}`
                }
            })  
            .then( res => { 
                console.log(res.data.resumen_tubos);
                setResumenTubos(res.data.resumen_tubos);
            })
            .catch( err => {
                console.log(err);
            }); 
        }    
    }, [of]);    

    const handleEmpresaChange = (event) => {
        setEmpresa(event.target.value);
    }

    const handleMaquinaChange = (event) => {
        setMaquina(event.target.value);
    }

    const handleOFChange = (event) => {
        setOf(event.target.value);
    }

    return (
        <React.Fragment>
            <TR_NavBar/>
            <Container fluid>
                    <Form onSubmit={(e) => e.preventDefault()}>
                        <Row>
                            <Col md={3}>
                                <Form.Group controlId="empresa">
                                    <Form.Label>Empresa</Form.Label>
                                    <Form.Control   size="lg"
                                                    as="select" 
                                                    value={empresa}
                                                    name='empresa'
                                                    onChange={handleEmpresaChange}>
                                                        {empresas && empresas.map( e => {
                                                            return (
                                                            <option key={e.id} value={e.id}>
                                                                {e.nombre}
                                                            </option>
                                                            )
                                                        })}
                                    </Form.Control>
                                </Form.Group>
                            </Col>
                            <Col md={2}>
                                <Form.Group controlId="maquina">
                                    <Form.Label>Maquina</Form.Label>
                                    <Form.Control   size="lg"
                                                    as="select" 
                                                    value={maquina}
                                                    name='maquina'
                                                    onChange={handleMaquinaChange}>
                                                        {maquinas && maquinas.map( m => {
                                                            return (
                                                            <option key={m.id} value={m.id}>
                                                                {m.maquina_siglas}
                                                            </option>
                                                            )
                                                        })}
                                    </Form.Control>
                                </Form.Group>
                            </Col>
                            <Col md={3}>
                                <Form.Group controlId="of">
                                    <Form.Label>OF *</Form.Label>
                                    <Form.Control type="text"  
                                                size="lg"
                                                name='of' 
                                                value={of}
                                                onChange={handleOFChange}> 
                                    </Form.Control>
                                </Form.Group>
                            </Col>
                        </Row>
                        <Row>
                            <Col md={12}>
                                <TR_ResumenTubos Tubos={resumenTubos} />
                            </Col>
                        </Row>
                    </Form>
                </Container>
        </React.Fragment>
    );  
}

export default TR_TubosPaquetes;