import {
    get_applicant_pooling_service,
    get_employee_applicants_service,
} from "../services/applicants-service";
import {
    get_employee_change_form_by_id_service,
    get_employee_change_form_service,
} from "../services/employee-change-form-service";
import {
    get_acknowledgement_service,
    get_account_pending_history_service,
    get_account_pendings_service,
    get_attritions_service,
    get_employees_service,
    get_probationary_service,
    get_regular_service,
} from "../services/employee-relation-service";
import {
    get_all_leader_service,
    get_leader_by_id_service,
    get_leader_service,
} from "../services/er-leaders-service";
import {
    get_201_files_service,
    get_attrition_by_id_service,
    get_corrective_action_by_id_service,
    get_corrective_actions_specific_leader_service,
    performance_management_dashboard_service,
    get_reach_specific_leader_service,
    search_employee_service,
    get_pip_service,
    get_pip_by_id_service,
    get_reach_service,
} from "../services/human-resources-service";
import {
    get_performance_evaluation_by_id_service,
    get_performance_evaluation_service,
} from "../services/performance-evaluation-service";
import { employeeRelationSlice } from "./employee-relation-slice";

export function get_employees_thunk(all = false, lite = false) {
    return async function (dispatch, getState) {
        dispatch(employeeRelationSlice.actions.setEmployeesLoading(true));
        try {
            const result = await get_employees_service(undefined, all, lite);
            dispatch(
                employeeRelationSlice.actions.setEmployees(result.employees),
            );
        } finally {
            dispatch(employeeRelationSlice.actions.setEmployeesLoading(false));
        }
    };
}

export function get_account_pendings_thunk() {
    return async function (dispatch) {
        dispatch(employeeRelationSlice.actions.setAccountPendingsLoading(true));
        try {
            const result = await get_account_pendings_service();
            dispatch(employeeRelationSlice.actions.setAccountPendings(result));
        } finally {
            dispatch(
                employeeRelationSlice.actions.setAccountPendingsLoading(false),
            );
        }
    };
}

export function performance_management_dashboard_thunk() {
    return async function (dispatch) {
        const result = await performance_management_dashboard_service();
        dispatch(employeeRelationSlice.actions.setPMDashboard(result));
    };
}

export function get_account_pending_history_thunk() {
    return async function (dispatch) {
        dispatch(
            employeeRelationSlice.actions.setAccountPendingHistoryLoading(true),
        );
        try {
            const result = await get_account_pending_history_service();
            dispatch(
                employeeRelationSlice.actions.setAccountPendingHistory(result),
            );
        } finally {
            dispatch(
                employeeRelationSlice.actions.setAccountPendingHistoryLoading(
                    false,
                ),
            );
        }
    };
}

export function get_attritions_thunk() {
    return async function (dispatch, getState) {
        const result = await get_attritions_service();
        dispatch(employeeRelationSlice.actions.setAttritions(result.data));
    };
}

export function get_pip_thunk() {
    return async function (dispatch, getState) {
        const result = await get_pip_service();
        dispatch(employeeRelationSlice.actions.setPIPs(result));
    };
}
export function get_pip_by_id_thunk(id) {
    return async function (dispatch, getState) {
        const result = await get_pip_by_id_service(id);
        dispatch(employeeRelationSlice.actions.setPIP(result));
    };
}

export function get_reach_specific_leader_thunk() {
    return async function (dispatch, getState) {
        const result = await get_reach_specific_leader_service();
        dispatch(employeeRelationSlice.actions.setReaches(result.data));
    };
}
export function get_reach_thunk() {
    return async function (dispatch, getState) {
        const result = await get_reach_service();
        dispatch(employeeRelationSlice.actions.setReaches(result.data));
    };
}


export function get_corrective_action_by_id_thunk(id) {
    return async function (dispatch, getState) {
        const result = await get_corrective_action_by_id_service(id);
        dispatch(
            employeeRelationSlice.actions.setCorrectiveAction(result.data),
        );
    };
}

export function get_corrective_actions_specific_leader_thunk() {
    return async function (dispatch, getState) {
        const result = await get_corrective_actions_specific_leader_service();
        dispatch(
            employeeRelationSlice.actions.setCorrectiveActions(result.data),
        );
    };
}

export function search_employee_thunk(value) {
    return async function (dispatch, getState) {
        const result = await search_employee_service(value);
        dispatch(employeeRelationSlice.actions.setEmployee(result.data));
    };
}

export function get_201_files_thunk(value) {
    return async function (dispatch, getState) {
        const result = await get_201_files_service(value);
        dispatch(employeeRelationSlice.actions.setFiles(result.data));
    };
}

export function get_attrition_by_id_thunk(id) {
    return async function (dispatch, getState) {
        const result = await get_attrition_by_id_service(id);
        dispatch(employeeRelationSlice.actions.setAttrition(result.data));
    };
}

export function get_employee_applicants_thunk() {
    return async function (dispatch, getState) {
        const result = await get_employee_applicants_service();
        dispatch(employeeRelationSlice.actions.setApplicants(result.data));
    };
}

export function get_applicant_pooling_thunk() {
    return async function (dispatch, getState) {
        const result = await get_applicant_pooling_service();
        dispatch(employeeRelationSlice.actions.setPools(result.data));
    };
}

export function get_probationary_thunk() {
    return async function (dispatch, getState) {
        const result = await get_probationary_service();
        dispatch(employeeRelationSlice.actions.setProbationaries(result.data));
    };
}

export function get_regular_thunk() {
    return async function (dispatch, getState) {
        const result = await get_regular_service();
        dispatch(employeeRelationSlice.actions.setRegulars(result.data));
    };
}

export function get_leader_thunk() {
    return async function (dispatch, getState) {
        const result = await get_leader_service();
        dispatch(employeeRelationSlice.actions.setLeaders(result.data));
        dispatch(employeeRelationSlice.actions.setUsers(result.users));
    };
}
export function get_all_leader_thunk() {
    return async function (dispatch, getState) {
        const result = await get_all_leader_service();
        dispatch(employeeRelationSlice.actions.setLeaders(result.data));
    };
}


export function get_leader_by_id_thunk(id) {
    return async function (dispatch, getState) {
        const result = await get_leader_by_id_service(id);
        dispatch(employeeRelationSlice.actions.setLeader(result.data));
    };
}
export function get_performance_evaluation_by_id_thunk(id) {
    return async function (dispatch, getState) {
        const result = await get_performance_evaluation_by_id_service(id);
        dispatch(employeeRelationSlice.actions.setEvaluation(result.data));
    };
}

export function get_performance_evaluation_thunk() {
    return async function (dispatch, getState) {
        const result = await get_performance_evaluation_service();
        dispatch(employeeRelationSlice.actions.setEvaluations(result.data));
    };
}

export function get_employee_change_form_thunk() {
    return async function (dispatch, getState) {
        const result = await get_employee_change_form_service();
        dispatch(employeeRelationSlice.actions.setChangeForms(result.data));
    };
}

export function get_employee_change_form_by_id_thunk(id) {
    return async function (dispatch, getState) {
        const result = await get_employee_change_form_by_id_service(id);
        dispatch(employeeRelationSlice.actions.setECF(result.data));
    };
}

export function get_acknowledgement_thunk() {
    return async function (dispatch, getState) {
        const result = await get_acknowledgement_service();
        dispatch(
            employeeRelationSlice.actions.setAcknowledgements(result.data),
        );
    };
}

// export function get_performance_evaluation_by_user_id_thunk(id) {
//     return async function (dispatch, getState) {
//         const result = await get_performance_evaluation_by_user_id_service(id);
//         dispatch(employeeRelationSlice.actions.setEvaluations(result.data));
//     };
// }
