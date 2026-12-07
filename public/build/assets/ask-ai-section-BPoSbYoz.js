import{r,j as e}from"./app-BiSNRtRj.js";import{r as C,g as v,s as z,e as f,t as S,u as A,k as F}from"./index-qcGWEr5d.js";import{I as T}from"./index-B6iq5EWK.js";import I from"./ask-cocd-CJgiKBc3.js";import $ from"./ask-ticket-creation-BWTvo2hb.js";import D from"./ask-resignation-ErqUeFKq.js";import"./iconBase-CFYNVsiY.js";import"./human-resources-service-DvJAkZli.js";function _(){const[s,u]=r.useState(!1),[a,i]=r.useState("menu"),[g,n]=r.useState("forward"),[w,j]=r.useState([{role:"ai",text:"Hi there! Describe an infraction or scenario and I will check the Code of Conduct for you."}]),[c,o]=r.useState(null),[l,d]=r.useState(null),b=()=>u(t=>!t);r.useEffect(()=>{if(!s)return;const t=h=>{h.key==="Escape"&&u(!1)};return window.addEventListener("keydown",t),()=>window.removeEventListener("keydown",t)},[s]),r.useEffect(()=>{const t=h=>{const m=h.detail;m&&(n("forward"),o({id:m.department_id,name:m.department_name||"Ticket Support"}),d(m),i("ticket"),u(!0))};return window.addEventListener("ai-ticket:open",t),()=>window.removeEventListener("ai-ticket:open",t)},[]);const x=t=>{n("forward"),i(t)},k=t=>{n(t?"forward":"backward"),o(t)},y=()=>{if(n("backward"),l){d(null),o(null),i("menu");return}a==="ticket"&&c?o(null):i("menu")},p=()=>a==="cocd"?"Ask AI For Code of Conduct":a==="ticket"?l?`${l.ticket_number} - ${l.department_name||"Chat"}`:c?`New Ticket - ${c.name}`:"Select a Department":a==="resignation"?"File Resignation":"AI Assistant",N=`${a}-${l?.id??c?.id??"root"}`;return e.jsxs("div",{className:"fixed bottom-6 right-6 z-40 flex flex-col items-end pointer-events-none",children:[e.jsx("style",{children:`
                @keyframes slideInForward {
                    from {
                        opacity: 0;
                        transform: translateX(18px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }
                @keyframes slideInBackward {
                    from {
                        opacity: 0;
                        transform: translateX(-18px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }
                @keyframes fadeSlideUp {
                    from {
                        opacity: 0;
                        transform: translateY(8px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                .animate-slide-forward {
                    animation: slideInForward 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
                .animate-slide-backward {
                    animation: slideInBackward 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
                .animate-header-title {
                    animation: fadeSlideUp 0.22s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
            `}),e.jsxs("div",{role:"dialog","aria-label":p(),"aria-hidden":!s,inert:s?void 0:"",className:`
                    mb-3 w-[calc(100vw-3rem)] sm:w-96 h-[500px] max-h-[calc(100vh-7rem)]
                    bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden
                    origin-bottom-right flex flex-col
                    transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]
                    ${s?"opacity-100 scale-100 translate-y-0 pointer-events-auto visible":"opacity-0 scale-90 translate-y-4 pointer-events-none invisible"}
                `,children:[e.jsxs("div",{className:"bg-gradient-to-r from-indigo-600 to-purple-600 p-4 flex justify-between items-center text-white shrink-0",children:[e.jsxs("div",{className:"flex items-center gap-2 min-w-0",children:[e.jsxs("div",{className:"relative w-7 h-7 flex items-center justify-center shrink-0",children:[e.jsx("button",{type:"button",onClick:y,className:`p-1.5 rounded-full hover:bg-white/20 transition-all duration-200 absolute ${a!=="menu"?"opacity-100 scale-100 rotate-0 pointer-events-auto":"opacity-0 scale-75 -rotate-45 pointer-events-none"}`,"aria-label":"Go back",children:e.jsx(C,{size:18})}),e.jsx(T,{size:20,className:`text-purple-200 transition-all duration-200 absolute ${a==="menu"?"opacity-100 scale-100 rotate-0":"opacity-0 scale-75 rotate-45 pointer-events-none"}`})]}),e.jsx("h3",{className:"font-semibold text-sm truncate animate-header-title",children:p()},p())]}),e.jsx("button",{type:"button",onClick:b,className:"hover:bg-white/20 active:scale-90 p-1.5 rounded-full transition-all duration-150 shrink-0","aria-label":"Close",children:e.jsx(v,{size:18})})]}),e.jsxs("div",{className:`flex-1 flex flex-col min-h-0 ${g==="forward"?"animate-slide-forward":"animate-slide-backward"}`,children:[a==="menu"&&e.jsxs("div",{className:"p-5 flex-1 bg-slate-50 flex flex-col justify-center gap-3 overflow-y-auto",children:[e.jsxs("div",{className:"mb-2",children:[e.jsx("p",{className:"text-sm font-semibold text-slate-800",children:"How can I help you today?"}),e.jsx("p",{className:"text-xs text-slate-500 mt-0.5",children:"Choose an option below to get started."})]}),e.jsxs("button",{type:"button",onClick:()=>x("cocd"),className:"w-full text-left p-4 bg-white hover:bg-purple-50 border border-slate-200 hover:border-purple-300 rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between group",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"p-2.5 rounded-lg bg-purple-100 text-purple-600 transition-transform duration-200 group-hover:scale-105",children:e.jsx(z,{size:18})}),e.jsxs("div",{children:[e.jsx("p",{className:"text-sm font-semibold text-slate-800",children:"Ask For COCD"}),e.jsx("p",{className:"text-xs text-slate-500",children:"Check Code of Conduct & penalties"})]})]}),e.jsx(f,{size:18,className:"text-slate-400 group-hover:text-purple-600 group-hover:translate-x-1 transition-all duration-200"})]}),e.jsxs("button",{type:"button",onClick:()=>{d(null),o(null),x("ticket")},className:"w-full text-left p-4 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between group",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"p-2.5 rounded-lg bg-indigo-100 text-indigo-600 transition-transform duration-200 group-hover:scale-105",children:e.jsx(S,{size:18})}),e.jsxs("div",{children:[e.jsx("p",{className:"text-sm font-semibold text-slate-800",children:"Create a Ticket"}),e.jsx("p",{className:"text-xs text-slate-500",children:"Submit a request to a department"})]})]}),e.jsx(f,{size:18,className:"text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-1 transition-all duration-200"})]}),e.jsxs("button",{type:"button",onClick:()=>x("resignation"),className:"w-full text-left p-4 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 rounded-xl shadow-sm hover:shadow transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] flex items-center justify-between group",children:[e.jsxs("div",{className:"flex items-center gap-3",children:[e.jsx("div",{className:"p-2.5 rounded-lg bg-rose-100 text-rose-600 transition-transform duration-200 group-hover:scale-105",children:e.jsx(A,{size:18})}),e.jsxs("div",{children:[e.jsx("p",{className:"text-sm font-semibold text-slate-800",children:"File Resignation"}),e.jsx("p",{className:"text-xs text-slate-500",children:"Submit resignation notice to HR"})]})]}),e.jsx(f,{size:18,className:"text-slate-400 group-hover:text-rose-600 group-hover:translate-x-1 transition-all duration-200"})]})]}),a==="cocd"&&e.jsx(I,{isOpen:s,messages:w,setMessages:j}),a==="ticket"&&e.jsx($,{activeTicket:l,selectedDepartment:c,setSelectedDepartment:k,onBackToMenu:()=>{n("backward"),d(null),o(null),i("menu")}}),a==="resignation"&&e.jsx(D,{onBackToMenu:()=>{n("backward"),i("menu")}})]},N)]}),e.jsxs("button",{type:"button",onClick:b,"aria-expanded":s,"aria-label":"Toggle AI Chat",className:`
                    pointer-events-auto relative flex h-14 w-14 items-center justify-center rounded-full shadow-lg hover:shadow-xl
                    transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] transform hover:-translate-y-1 active:scale-95
                    ${s?"bg-slate-800 text-white hover:bg-slate-700":"bg-gradient-to-r from-indigo-600 to-purple-600 text-white"}
                `,children:[e.jsx("div",{className:`transition-all duration-300 absolute ${s?"scale-100 rotate-0 opacity-100":"scale-50 -rotate-90 opacity-0"}`,children:e.jsx(v,{size:26})}),e.jsx("div",{className:`transition-all duration-300 ${s?"scale-50 rotate-90 opacity-0":"scale-100 rotate-0 opacity-100"}`,children:e.jsx(F,{size:26})})]})]})}export{_ as default};
