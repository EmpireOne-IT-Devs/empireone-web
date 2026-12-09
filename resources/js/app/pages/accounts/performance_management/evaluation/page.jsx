import React, { useEffect, useState } from "react";
import PerformanceManagementLayout from "./../layout";
import PerformanceEvaluationForm from "./_sections/create-pef-section";
export default function Page() {
    return (
        <PerformanceManagementLayout>
            <PerformanceEvaluationForm />
        </PerformanceManagementLayout>
    );
}
