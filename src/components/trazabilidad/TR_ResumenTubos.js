import React from 'react';
import {Table} from 'react-bootstrap';

const TR_ResumenTubos = ({Tubos}) => {

    return (
        <React.Fragment>
            <h4>Resumen Tubos</h4>
            <Table striped bordered hover>
                <thead>
                    <tr>
                        <th>IdArticulo</th>
                        <th>Descripción</th>
                        <th>Tubos asignados</th>
                        <th>Tubos pendientes</th>
                        <th>Total tubos</th>
                    </tr>
                </thead>
                <tbody>
                    {Tubos&&Tubos.map((tubo) => (
                        <tr key={tubo.tubo_id}> 
                            <td>{tubo.IdArticulo}</td>
                            <td>{tubo.descripcion}</td>
                            <td>{tubo.total_asignados}</td>
                            <td>{tubo.total_pendientes}</td>
                            <td>{tubo.total_tubos}</td>
                        </tr>
                    ))}
                </tbody>
            </Table>
        </React.Fragment>
    );
}

export default TR_ResumenTubos;