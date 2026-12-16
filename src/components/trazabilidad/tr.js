import React from "react";
import { Switch, Route } from 'react-router-dom';
import TR_Main from "./TR_Main";
import TR_TubosPaquetes from "./TR_TubosPaquetes";

const TR = () => {
    return (
        <React.Fragment>
            <Switch>
                <Route path='/trazabilidad/flejes' component={TR_Main} />
                <Route path='/trazabilidad/paquetes' component={TR_TubosPaquetes} />
            </Switch>
        </React.Fragment>
    )
}
export default TR;