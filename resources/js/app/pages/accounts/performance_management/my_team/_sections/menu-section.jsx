import Menu from "@/app/_components/menu";
import { FcFolder } from "react-icons/fc";
import CreateREACHSection from "./create-reach-section";
import CreateCorrectiveActionSection from "./create-corrective-action-section";
import EditEmployeeSection from "./edit-employee-section";
import PerformanceEvaluationForm from "./create-pef-section";

export default function MenuSection({ props_data }) {
    const menuOptions = [
        {
            // Case 1: Passing a custom JSX component directly
            component: <EditEmployeeSection props_data={props_data} />,
        },
        {
            // Case 1: Passing a custom JSX component directly
            component: <CreateREACHSection props_data={props_data} />,
        },
        {
            // Case 1: Passing a custom JSX component directly
            component: (
                <CreateCorrectiveActionSection props_data={props_data} />
            ),
        },
        ...(props_data?.evaluation3th || props_data?.evaluation5th ||  props_data?.evaluation_extended
            ? [
                  {
                      // Case 1: Passing a custom JSX component directly
                      component: (
                          <PerformanceEvaluationForm props_data={props_data} />
                      ),
                  },
              ]
            : []),

        // {
        //     // Case 2: Standard menu item with onClick handler
        //     label: 'View Projects',
        //     icon: FcFolder,
        //     onClick: () => alert('Clicked projects')
        // }
    ];

    return <Menu items={menuOptions} />;
}
