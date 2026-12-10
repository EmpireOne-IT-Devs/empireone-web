<<<<<<< HEAD:public/build/assets/ask-cocd-CAgRmm0w.js
<<<<<<<< HEAD:public/build/assets/ask-cocd-BwqnfN7v.js
import{r as n,j as r}from"./app-8H6CBoyB.js";import{w as _}from"./index-BySPQE8y.js";import{g as y}from"./human-resources-service-cAi6vHfY.js";import"./iconBase-F4O6q5RK.js";function N({isOpen:p,messages:f,setMessages:i}){const[l,m]=n.useState(""),[a,x]=n.useState(!1),d=n.useRef(null),c=n.useRef(null);n.useEffect(()=>{p&&d.current&&setTimeout(()=>d.current.focus(),100)},[p]),n.useEffect(()=>{c.current&&c.current.scrollIntoView({behavior:"smooth"})},[f,a]);const b=t=>{if(t?.offenses&&t.offenses.length>0){const s=t.offenses.map((e,o)=>{const u=e.sanctions_ladder?`
========
import{r as n,j as r}from"./app-DgYYelu1.js";import{w as _}from"./index-BEe-A4H5.js";import{g as y}from"./human-resources-service-ByJ_mC4C.js";import"./iconBase-C1s3tP1s.js";function N({isOpen:p,messages:f,setMessages:i}){const[l,m]=n.useState(""),[a,x]=n.useState(!1),d=n.useRef(null),c=n.useRef(null);n.useEffect(()=>{p&&d.current&&setTimeout(()=>d.current.focus(),100)},[p]),n.useEffect(()=>{c.current&&c.current.scrollIntoView({behavior:"smooth"})},[f,a]);const b=t=>{if(t?.offenses&&t.offenses.length>0){const s=t.offenses.map((e,o)=>{const u=e.sanctions_ladder?`
>>>>>>>> 4fd84f707de9ea11b37c3db37f420f018aa537c2:public/build/assets/ask-cocd-CAgRmm0w.js
=======
import{r as n,j as r}from"./app-BfQbwlzN.js";import{w as _}from"./index-CG9t86zW.js";import{g as y}from"./human-resources-service-D1sbyBqo.js";import"./iconBase-Dg-NvIW5.js";function N({isOpen:p,messages:f,setMessages:i}){const[l,m]=n.useState(""),[a,x]=n.useState(!1),d=n.useRef(null),c=n.useRef(null);n.useEffect(()=>{p&&d.current&&setTimeout(()=>d.current.focus(),100)},[p]),n.useEffect(()=>{c.current&&c.current.scrollIntoView({behavior:"smooth"})},[f,a]);const b=t=>{if(t?.offenses&&t.offenses.length>0){const s=t.offenses.map((e,o)=>{const u=e.sanctions_ladder?`
>>>>>>> 378b04ca9fa72a6db078768221b0f4ad00f48297:public/build/assets/ask-cocd-BHGWJClp.js
  - 1st: ${e.sanctions_ladder["1st"]||"N/A"}
  - 2nd: ${e.sanctions_ladder["2nd"]||"N/A"}
  - 3rd: ${e.sanctions_ladder["3rd"]||"N/A"}
  - 4th: ${e.sanctions_ladder["4th"]||"N/A"}`:"";return`📌 [Offense ${o+1}] Section ${e.section_number}
Group: ${e.classification_group}
Clearing Period: ${e.clearing_period||"N/A"}
Violation: ${e.code_of_discipline_section}
Recommended Penalty: ${e.recommended_penalty}
Sanctions Ladder:${u}
Explanation: ${e.specific_violation_explanation}`}).join(`

-------------------------

`);return`⚠️ Found ${t.total_offenses_detected} Offense(s) Detected:

${s}

⚖️ Highest Penalty Rule:
${t.highest_penalty_rule}

📋 Due Process Protocol:
${t.due_process_protocol}`}return t?.reply||t?.message||"No infractions detected for the submitted description."},h=async t=>{t.preventDefault();const s=l.trim();if(s){i(e=>[...e,{role:"user",text:s}]),m(""),x(!0);try{const e=await y({description_of_infraction:s}),o=e?.data!==void 0?e.data:e,u=b(o);i(g=>[...g,{role:"ai",text:u}])}catch(e){console.error("AI Error:",e),i(o=>[...o,{role:"ai",text:"Sorry, I encountered an error processing your request. Please try again."}])}finally{x(!1)}}};return r.jsxs(r.Fragment,{children:[r.jsxs("div",{className:"p-4 flex-1 overflow-y-auto bg-slate-50 flex flex-col gap-3",children:[f.map((t,s)=>r.jsx("div",{className:`p-3 rounded-lg shadow-sm border max-w-[85%] ${t.role==="user"?"bg-purple-600 text-white self-end rounded-tr-none border-purple-700":"bg-white text-slate-700 border-slate-100 self-start rounded-tl-none"}`,children:r.jsx("p",{className:"text-sm whitespace-pre-wrap leading-relaxed break-words font-sans",children:t.text})},s)),a&&r.jsxs("div",{className:"bg-white p-4 rounded-lg shadow-sm border border-slate-100 self-start rounded-tl-none flex gap-1.5 items-center",children:[r.jsx("div",{className:"w-2 h-2 bg-slate-400 rounded-full animate-bounce"}),r.jsx("div",{className:"w-2 h-2 bg-slate-400 rounded-full animate-bounce",style:{animationDelay:"0.15s"}}),r.jsx("div",{className:"w-2 h-2 bg-slate-400 rounded-full animate-bounce",style:{animationDelay:"0.3s"}})]}),r.jsx("div",{ref:c})]}),r.jsxs("form",{onSubmit:h,className:"p-3 border-t border-slate-100 bg-white flex items-center gap-2 shrink-0",children:[r.jsx("input",{ref:d,type:"text",value:l,onChange:t=>m(t.target.value),placeholder:"Describe an infraction or scenario...",disabled:a,className:"flex-1 bg-slate-100 border-transparent focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-200 rounded-full px-4 py-2 text-sm outline-none transition-all placeholder:text-slate-400 text-slate-700 disabled:opacity-50"}),r.jsx("button",{type:"submit",disabled:!l.trim()||a,className:"bg-purple-600 text-white p-2.5 rounded-full hover:bg-purple-700 disabled:opacity-50 disabled:hover:bg-purple-600 transition-colors shadow-sm",children:r.jsx(_,{size:16})})]})]})}export{N as default};
