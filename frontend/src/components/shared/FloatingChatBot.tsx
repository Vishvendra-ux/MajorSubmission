import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  ExternalLink,
  FileSearch,
  Maximize2,
  MessageSquare,
  Minus,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Button } from '../ui/Primitives';

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  citations?: { id: number; title: string; location: string; excerpt: string }[];
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'm-1',
    sender: 'ai',
    text: 'Hello! I am your SUMIND-IQ AI Assistant. Ask me anything about our zero-hallucination platform, grounded citations, supported document formats, or role permissions.',
    timestamp: 'Just now',
  },
];

const QUICK_PROMPTS = [
  'What file formats are supported?',
  'How does Grounded RAG with citations work?',
  'What demo accounts can I test with?',
  'Explain Admin vs Manager vs Employee roles',
];

const CANNED_RESPONSES: Record<
  string,
  { text: string; citations: { id: number; title: string; location: string; excerpt: string }[] }
> = {
  formats: {
    text: 'SUMIND-IQ ingests PDF (with Tesseract OCR fallback), DOCX, PPTX, XLSX, and TXT files through a strict 17-stage pipeline preserving page, slide, sheet, and section location labels.',
    citations: [
      {
        id: 1,
        title: 'Multi-Format Ingestion Spec',
        location: 'Section 2.1 Â· Extractors',
        excerpt:
          'Supports PDF, DOCX, PPTX, XLSX, TXT with magic-byte validation and Tesseract OCR fallback.',
      },
    ],
  },
  citations: {
    text: 'Every statement is verified against retrieved chunks from authorised documents. If the evidence is insufficient, SUMIND-IQ refuses to invent answers and strips ungrounded claims.',
    citations: [
      {
        id: 1,
        title: 'Anti-Hallucination & Citation Engine',
        location: 'Page 5 Â· CitationValidator',
        excerpt:
          'CitationValidator maps [Source N] markers to authoritative database chunks, eliminating hallucinations.',
      },
    ],
  },
  accounts: {
    text: 'You can test with pre-seeded demo accounts: Admin (admin@sumind-iq.demo / Admin@12345), Manager (manager@sumind-iq.demo / Manager@12345), or Employee (employee@sumind-iq.demo / Employee@12345).',
    citations: [
      {
        id: 1,
        title: 'System Seed & RBAC Configuration',
        location: 'Docs Â· Setup & Testing',
        excerpt:
          'Default accounts pre-configured across multi-tier RBAC for isolated tenant testing.',
      },
    ],
  },
  roles: {
    text: 'Admin manages users, roles, workspaces, and audit logs. Manager views team documents and analytics. Employee uploads and queries authorised documents in their workspace.',
    citations: [
      {
        id: 1,
        title: 'RBAC & Access Control Policy',
        location: 'Section 4 Â· Role Matrix',
        excerpt:
          'Pre-retrieval filtering restricts vector similarity strictly to documents allowed for the requesting role.',
      },
    ],
  },
};

export function FloatingChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [activeCitation, setActiveCitation] = useState<{
    id: number;
    title: string;
    location: string;
    excerpt: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized]);

  const handleSend = (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Formulate intelligent grounded response
    setTimeout(() => {
      let matched = CANNED_RESPONSES.citations;
      const lower = query.toLowerCase();

      if (lower.includes('format') || lower.includes('file') || lower.includes('pdf') || lower.includes('excel')) {
        matched = CANNED_RESPONSES.formats;
      } else if (lower.includes('account') || lower.includes('login') || lower.includes('demo') || lower.includes('password')) {
        matched = CANNED_RESPONSES.accounts;
      } else if (lower.includes('role') || lower.includes('admin') || lower.includes('manager') || lower.includes('permission')) {
        matched = CANNED_RESPONSES.roles;
      }

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: matched.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        citations: matched.citations,
      };

      setMessages((prev) => [...prev, aiMsg]);
      setIsTyping(false);
    }, 600);
  };

  return (
    <>
      {/* Floating Action Button (Always visible at bottom right) */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2.5">
        {!isOpen && (
          <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 animate-fade-in">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              Need help? Ask AI
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setIsOpen((prev) => !prev);
            setIsMinimized(false);
          }}
          aria-label="Open AI knowledge assistant chat"
          className="group relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white shadow-xl shadow-blue-600/30 transition-all duration-300 hover:scale-105 hover:shadow-blue-600/40 focus:outline-none focus:ring-4 focus:ring-blue-500/25 active:scale-95"
        >
          {isOpen ? (
            <X className="h-6 w-6 transition-transform duration-200 group-hover:rotate-90" />
          ) : (
            <>
              <Bot className="h-6 w-6 transition-transform duration-200 group-hover:scale-110" />
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-4 w-4 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-950" />
              </span>
            </>
          )}
        </button>
      </div>

      {/* Floating Chat Drawer / Window */}
      {isOpen && (
        <div
          className={`fixed bottom-24 right-6 z-50 w-[92vw] max-w-[390px] rounded-3xl border border-slate-200/90 bg-white shadow-2xl backdrop-blur-xl transition-all duration-200 dark:border-slate-800 dark:bg-slate-900 sm:w-[390px] overflow-hidden flex flex-col ${
            isMinimized ? 'h-16' : 'h-[540px] max-h-[80vh]'
          }`}
        >
          {/* Header */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 bg-gradient-to-r from-blue-600 to-indigo-600 px-4 text-white dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-xs">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold text-white">SUMIND-IQ Assistant</h3>
                  <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </div>
                <p className="text-[11px] text-blue-100">Grounded AI with Source Citations</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsMinimized((prev) => !prev)}
                className="rounded-lg p-1.5 text-blue-100 transition-colors hover:bg-white/15 hover:text-white"
                title={isMinimized ? 'Expand' : 'Minimize'}
              >
                {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minus className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-blue-100 transition-colors hover:bg-white/15 hover:text-white"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body Content (if not minimized) */}
          {!isMinimized && (
            <>
              {/* Message List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.sender === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                        m.sender === 'user'
                          ? 'rounded-br-xs bg-gradient-to-br from-blue-600 to-indigo-600 text-white'
                          : 'rounded-bl-xs border border-slate-200/80 bg-slate-50/90 text-slate-800 dark:border-slate-800 dark:bg-slate-950/80 dark:text-slate-200'
                      }`}
                    >
                      {m.text}

                      {/* Source Citation Badges */}
                      {m.citations && m.citations.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Verified Sources:
                          </p>
                          {m.citations.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setActiveCitation(c)}
                              className="flex items-center gap-1.5 rounded-lg border border-blue-200/80 bg-blue-50/70 px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300 w-full text-left transition-colors"
                            >
                              <FileSearch className="h-3 w-3 shrink-0" />
                              <span className="truncate flex-1">{c.title}</span>
                              <span className="shrink-0 text-[10px] font-semibold opacity-75">
                                {c.location}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="mt-1 px-1 text-[10px] text-slate-400">
                      {m.timestamp}
                    </span>
                  </div>
                ))}

                {isTyping && (
                  <div className="flex items-center gap-1 rounded-2xl rounded-bl-xs border border-slate-200/80 bg-slate-50/90 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/80 w-fit">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:0.2s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:0.4s]" />
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Prompts */}
              <div className="border-t border-slate-100 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-950/40">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quick Questions:
                </p>
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-blue-300 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-blue-300 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Area */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 border-t border-slate-100 p-3 dark:border-slate-800 bg-white dark:bg-slate-900"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask a question about SUMIND-IQ..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              {/* Console Link Footer */}
              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-2 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <span>Want to ask about company files?</span>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  Sign In <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </>
          )}
        </div>
      )}

      {/* Active Citation Inspection Modal */}
      {activeCitation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between">
              <div>
                <Badge variant="blue">SOURCE CITATION #{activeCitation.id}</Badge>
                <h4 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                  {activeCitation.title}
                </h4>
                <p className="text-xs text-slate-500">{activeCitation.location}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCitation(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs italic text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              "{activeCitation.excerpt}"
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setActiveCitation(null)}>
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
