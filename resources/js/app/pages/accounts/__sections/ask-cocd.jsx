import React, { useState, useRef, useEffect } from 'react';
import { FiSend as Send } from "react-icons/fi";
import { get_ai_cocd_service } from '@/app/services/human-resources-service';

export default function AskCocd({ isOpen, messages, setMessages }) {
    const [query, setQuery] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const inputRef = useRef(null);
    const chatEndRef = useRef(null);

    useEffect(() => {
        if (isOpen && inputRef.current) {
            setTimeout(() => inputRef.current.focus(), 100);
        }
    }, [isOpen]);

    useEffect(() => {
        if (chatEndRef.current) {
            chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isLoading]);

    const formatAiResponse = (data) => {
        if (data?.offenses && data.offenses.length > 0) {
            const offensesList = data.offenses.map((offense, index) => {
                const ladder = offense.sanctions_ladder
                    ? `\n  - 1st: ${offense.sanctions_ladder['1st'] || 'N/A'}\n  - 2nd: ${offense.sanctions_ladder['2nd'] || 'N/A'}\n  - 3rd: ${offense.sanctions_ladder['3rd'] || 'N/A'}\n  - 4th: ${offense.sanctions_ladder['4th'] || 'N/A'}`
                    : '';

                return (
                    `📌 [Offense ${index + 1}] Section ${offense.section_number}\n` +
                    `Group: ${offense.classification_group}\n` +
                    `Clearing Period: ${offense.clearing_period || 'N/A'}\n` +
                    `Violation: ${offense.code_of_discipline_section}\n` +
                    `Recommended Penalty: ${offense.recommended_penalty}\n` +
                    `Sanctions Ladder:${ladder}\n` +
                    `Explanation: ${offense.specific_violation_explanation}`
                );
            }).join('\n\n-------------------------\n\n');

            return (
                `⚠️ Found ${data.total_offenses_detected} Offense(s) Detected:\n\n` +
                `${offensesList}\n\n` +
                `⚖️ Highest Penalty Rule:\n${data.highest_penalty_rule}\n\n` +
                `📋 Due Process Protocol:\n${data.due_process_protocol}`
            );
        }

        return data?.reply || data?.message || "No infractions detected for the submitted description.";
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const userText = query.trim();
        if (!userText) return;

        setMessages(prev => [...prev, { role: 'user', text: userText }]);
        setQuery('');
        setIsLoading(true);

        try {
            const response = await get_ai_cocd_service({ description_of_infraction: userText });
            const responseData = response?.data !== undefined ? response.data : response;
            const aiText = formatAiResponse(responseData);

            setMessages(prev => [...prev, { role: 'ai', text: aiText }]);
        } catch (error) {
            console.error("AI Error:", error);
            setMessages(prev => [
                ...prev,
                { role: 'ai', text: "Sorry, I encountered an error processing your request. Please try again." }
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <>
            <div className="p-4 flex-1 overflow-y-auto bg-slate-50 flex flex-col gap-3">
                {messages.map((msg, index) => (
                    <div
                        key={index}
                        className={`p-3 rounded-lg shadow-sm border max-w-[85%] ${msg.role === 'user'
                            ? 'bg-purple-600 text-white self-end rounded-tr-none border-purple-700'
                            : 'bg-white text-slate-700 border-slate-100 self-start rounded-tl-none'
                            }`}
                    >
                        <p className="text-sm whitespace-pre-wrap leading-relaxed break-words font-sans">
                            {msg.text}
                        </p>
                    </div>
                ))}

                {isLoading && (
                    <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-100 self-start rounded-tl-none flex gap-1.5 items-center">
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></div>
                        <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
                    </div>
                )}

                <div ref={chatEndRef} />
            </div>

            <form
                onSubmit={handleSubmit}
                className="p-3 border-t border-slate-100 bg-white flex items-center gap-2 shrink-0"
            >
                <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Describe an infraction or scenario..."
                    disabled={isLoading}
                    className="flex-1 bg-slate-100 border-transparent focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-200 rounded-full px-4 py-2 text-sm outline-none transition-all placeholder:text-slate-400 text-slate-700 disabled:opacity-50"
                />
                <button
                    type="submit"
                    disabled={!query.trim() || isLoading}
                    className="bg-purple-600 text-white p-2.5 rounded-full hover:bg-purple-700 disabled:opacity-50 disabled:hover:bg-purple-600 transition-colors shadow-sm"
                >
                    <Send size={16} />
                </button>
            </form>
        </>
    );
}