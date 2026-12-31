import React, { useEffect, useState } from "react";
import Layout from "../../../layout";
import store from "@/app/store/store";
import {
    get_employees_thunk,
    get_leader_thunk,
} from "@/app/redux/employee-relation-thunk";
import EmployeeRelationLayout from "../layout";
import SearchSection from "./_sections/search-section";
import PaginationSection from "./_sections/pagination-section";
import AddEmployeeSection from "./_sections/add-employee-section";
import EmployeesTableSection from "./_sections/employees-table-section";
import ExportEmployeeSection from "./_sections/export-employee-section";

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
                    {/* Changed to flex-col for mobile, and md:flex-row for desktop */}
                    <SearchSection />
                    {/* Added mt-4 to ensure proper spacing between controls and the card list */}
                    <div className="mt-4 flex flex-col gap-3">
                        <EmployeesTableSection loading={loading} />
                        <PaginationSection />
                    </div>
                </>
            </EmployeeRelationLayout>
        </Layout>
    );
}
