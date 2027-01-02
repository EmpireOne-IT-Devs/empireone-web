import React, { useEffect, useState } from "react";
import Layout from "../../../layout";
import store from "@/app/store/store";
import {
    get_employees_thunk,
    get_leader_thunk,
} from "@/app/redux/employee-relation-thunk";
import EmployeeRelationLayout from "../layout";
import AddEmployeeSection from "./_sections/add-employee-section";
import EmployeesTableSection from "./_sections/employees-table-section";
import ExportEmployeeSection from "./_sections/export-employee-section";
import PaginationSection from "./_sections/pagination-section";

export default function Page() {
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function get_data() {
            try {
                setLoading(true);
                (await store.dispatch(get_employees_thunk()),
                    setLoading(false));
            } catch (error) {
                setLoading(false);
            }
        }
        get_data();
    }, [window.location.search]);

    return (
        <Layout>
            <EmployeeRelationLayout>
                <>
                    {/* Added mt-4 to ensure proper spacing between controls and the card list */}
                    <div className="mt-4 flex flex-col gap-3">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                            <div className="flex items-center justify-end w-full gap-2.5 shrink-0">
                                <ExportEmployeeSection/>
                                <AddEmployeeSection />
                            </div>
                        </div>
                        <EmployeesTableSection loading={loading} />
                        <PaginationSection />
                    </div>
                </>
            </EmployeeRelationLayout>
        </Layout>
    );
}
