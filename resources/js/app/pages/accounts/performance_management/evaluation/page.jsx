import React, { useEffect, useState } from "react";
import PerformanceManagementLayout from "./../layout";
// import PerformanceEvaluationForm from "./_sections/create-pef-section";
import store from "@/app/store/store";
import { get_performance_evaluation_thunk } from "@/app/redux/employee-relation-thunk";
import TableSection from "./_sections/table-section";
export default function Page() {
    useEffect(() => {
        store.dispatch(get_performance_evaluation_thunk());
    }, []);

    return (
        <PerformanceManagementLayout>
            {/* <PerformanceEvaluationForm /> */}
            <TableSection />
        </PerformanceManagementLayout>
    );
}
