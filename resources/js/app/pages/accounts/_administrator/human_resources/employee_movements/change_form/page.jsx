import React, { useEffect, useState } from "react";
import Layout from "@/app/pages/accounts/layout";
import EmployeeRelationLayout from "../../layout";
import store from "@/app/store/store";
import { get_employee_change_form_thunk } from "@/app/redux/employee-relation-thunk";
import TabsSection from "../_sections/tabs-section";
import CreateECFSection from "./_sections/create-ecf-section";
import ChangeFormTableSection from "./_sections/change-form-table-section";
import PaginationSection from "./_sections/pagination-section";
import Loading from "@/app/_components/loading-page";
import ExportDataSection from "./_sections/export-data-section";

export default function Page() {
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function get_data() {
            try {
                await store.dispatch(get_employee_change_form_thunk());
                setLoading(false);
            } catch (error) {
                setLoading(false);
            }
        }
        get_data();
    }, [window.location.search]);

    return (
        <Layout>
            <EmployeeRelationLayout>
                <TabsSection />

                <div className="py-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 w-full">
                        <div className="w-full sm:w-auto">
                            <ExportDataSection />
                        </div>
                        <div className="w-full sm:w-auto flex justify-end">
                            <CreateECFSection />
                        </div>
                    </div>
                    <div className="flex flex-col gap-3">
                        <ChangeFormTableSection loading={loading} />
                        <PaginationSection />
                    </div>
                </div>

            </EmployeeRelationLayout>
        </Layout>
    );
}