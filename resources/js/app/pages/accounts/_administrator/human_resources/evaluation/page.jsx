import React, { useEffect, useState } from "react";
import PerformanceManagementLayout from "./../layout";
// import PerformanceEvaluationForm from "./_sections/create-pef-section";
import store from "@/app/store/store";
import { get_performance_evaluation_thunk } from "@/app/redux/employee-relation-thunk";
import TableSection from "./_sections/table-section";
import Layout from "../../../layout";

export default function Page() {
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;

        const fetchEvaluations = async () => {
            setLoading(true);
            try {
                await store.dispatch(get_performance_evaluation_thunk());
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchEvaluations();

        return () => {
            isMounted = false;
        };
    }, [window.location.search]);

    return (
        <Layout>
            <PerformanceManagementLayout>
                {/* <PerformanceEvaluationForm /> */}
                <TableSection isloading={loading} />
            </PerformanceManagementLayout>
        </Layout>
    );
}
