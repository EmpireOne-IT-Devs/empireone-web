import React, { useEffect } from "react";
import Layout from "./../layout";
import TableSection from "./_sections/table-section";
import HeaderSection from "./_sections/header-section";
import SearchSection from "./_sections/search-section";
import StatsSection from "./_sections/stats-section";
import store from "@/app/store/store";
import { get_documents_by_user_thunk } from "@/app/redux/applicant-thunk";
import MyDocumentsLayout from "./layout";
import { get_hr_director_thunk } from "@/app/redux/app-thunk";
import { list_my_liability_forms_thunk } from "@/app/redux/asset-liability-form-thunk";

export default function Page() {
    useEffect(() => {
        store.dispatch(get_documents_by_user_thunk());
        store.dispatch(get_hr_director_thunk());
        store.dispatch(list_my_liability_forms_thunk());
    }, []);
    return (
        <Layout>
            <MyDocumentsLayout>
                <div className="flex flex-col gap-3 w-full py-3">
                    <HeaderSection />
                    {/* <SearchSection /> */}
                    <StatsSection />
                    <TableSection />
                </div>
            </MyDocumentsLayout>
        </Layout>
    );
}
