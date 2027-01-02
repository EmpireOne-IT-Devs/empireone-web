import React, { useEffect, useState } from "react";
import Layout from "../../../layout";
import EmployeeRelationLayout from "../layout";
import TableSection from "./_sections/table-section";
import CreateLeadSection from "./_sections/create-lead-section";
import store from "@/app/store/store";
import { get_leader_thunk } from "@/app/redux/employee-relation-thunk";
import Loading from "@/app/_components/loading-page";

export default function Page() {
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function get_data() {
            await newFunction();
            async function newFunction() {
                    setLoading(true);
                try {
                    await store.dispatch(get_leader_thunk());
                    setLoading(false);
                } catch (error) {
                    setLoading(false);
                }
            }
        }
        get_data();
    }, [window.location.search]);

    return (
        <Layout>
            <EmployeeRelationLayout>
                <div className="flex-col flex gap-3 my-3">
                    <div className="flex w-full items-end justify-end">
                        <CreateLeadSection />
                    </div>
                    <TableSection loading={loading} />
                </div>
            </EmployeeRelationLayout>
        </Layout>
    );
}
