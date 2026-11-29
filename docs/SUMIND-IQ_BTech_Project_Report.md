# SUMIND-IQ: Enterprise AI Knowledge Management and Grounded RAG Platform

> **Companion Markdown & Renderable Mermaid Diagram Pack** for the formatted Microsoft Word report at `docs/SUMIND-IQ_BTech_Project_Report.docx` (GLA University B.Tech Final-Year Software-Based Project Report Template).

---

## Abstract

*Modern enterprises accumulate mission-critical operational knowledge across heterogeneous document formats—PDF policies, Word manuals, PowerPoint decks, Excel spreadsheets, plain-text runbooks, and scanned images—dispersed across departments with strict confidentiality boundaries. Conventional keyword search misses semantic intent, while unguarded generative AI assistants risk cross-tenant data leakage and hallucinated citations. SUMIND-IQ addresses these challenges through a full-stack, multi-tenant Enterprise AI Knowledge Management and Grounded Retrieval-Augmented Generation (RAG) platform engineered entirely on a unified TypeScript stack (React.js, Tailwind CSS, Node.js, Express.js, and MongoDB Atlas Vector Search).*

*SUMIND-IQ enforces security prior to retrieval through a six-rule Role-Based Access Control (RBAC) evaluator combining organisation isolation, explicit allow/deny document policies, workspace scoping, and role permissions. Uploaded files undergo magic-byte validation, SHA-256 duplicate detection, private AWS S3 object storage, BullMQ background ingestion, format-aware extraction (PDF.js, Mammoth.js, SheetJS, JSZip, and Tesseract.js OCR), overlapping chunking with exact location preservation, and 384-dimensional semantic vectorization. A key innovation is dual-mode grounded summarization: immediately after upload or on demand, users choose between Whole Document Summary and Specific Topic Summary, supplying a target topic so the engine filters and summarizes only relevant passages while refusing unsupported topics. Every assistant response validates inline `[Source N]` citations against retrieved chunks, enforces zero-hallucination refusals on insufficient evidence, and logs all actions in an exportable immutable audit trail.*

---

## Renderable Colored Diagrams (Mermaid)

You can render these diagrams in color (via VS Code Mermaid preview or https://mermaid.live) to export high-DPI colored PNGs if you want graphic figures alongside the structured diagrams already embedded in `SUMIND-IQ_BTech_Project_Report.docx`.

### Figure 3.1: High-Level System Architecture
```mermaid
flowchart TB
    UI["React.js + Tailwind CSS SPA (Vite, :5173)"] --> API["Node.js + Express.js API (/api/v1, :8000)"]
    API --> Guard["Rate Limiter + JWT/bcrypt Auth + 6-Rule Pre-Retrieval RBAC"]
    Guard --> S3[("AWS S3 Private Storage + Presigned URLs")]
    Guard --> Queue[("BullMQ + Redis Worker Queue")]
    Queue --> Ingest["Ingestion & OCR Pipeline (PDF.js, Mammoth, SheetJS, JSZip, Tesseract.js)"]
    Ingest --> Embed["384-d JS Semantic Embedding SDK"]
    Embed --> Mongo[("MongoDB + Atlas Vector Search (20 Collections)")]
    Guard --> Search["Hybrid Search ($vectorSearch + Lexical Overlap)"]
    Search --> Mongo
    Guard --> Summarizer["Dual-Mode Summarizer (Whole vs Specific Topic)"]
    Guard --> RAG["Grounded Multi-Turn RAG + [Source N] Verifier"]
    Summarizer --> Mongo
    RAG --> Mongo
```

### Figure 3.2: DFD Level 0 (Context Diagram)
```mermaid
flowchart LR
    Emp["Employee / Manager"] -->|"Documents, Topic Input, Queries"| Sys(("0.0 SUMIND-IQ Platform"))
    Sys -->|"Whole/Topic Summaries, Cited Answers"| Emp
    Adm["Administrator"] -->|"User Provisioning, ACL Policies, Config"| Sys
    Sys -->|"Analytics, Jobs, Audit CSV Export"| Adm
    Sys <-->|"Vectors, Prompts, S3 Objects"| Cloud["External Cloud (Gemini, MongoDB Atlas, S3, Redis)"]
```

### Figure 3.6: Sequence Diagram — Upload & Specific-Topic Summarization
```mermaid
sequenceDiagram
    actor User
    participant UI as React Upload & Summary UI
    participant API as Express API + RBAC
    participant Pipe as Ingestion & OCR Pipeline
    participant AI as Topic Summarizer
    participant DB as MongoDB + S3

    User->>UI: Drag & drop file(s)
    UI->>API: POST /api/v1/documents
    API->>Pipe: Validate magic bytes & SHA-256 dedup
    Pipe->>DB: Save private file + extract + chunk + 384-d embed
    API-->>UI: 201 Ready + suggested_topics + duplicate_warning
    User->>UI: Choose "Specific Topic Summary" + enter topic
    UI->>API: POST /api/v1/documents/:id/summary {mode:"topic", topic}
    API->>AI: Pre-authorized chunks + topic
    AI->>AI: Hybrid cosine + keyword filter (skip unrelated chunks)
    AI-->>API: Grounded topic summary + [Source N] citations
    API->>DB: Persist topic summary & audit log
    API-->>UI: 200 JSON (matched_chunk_count / total_chunk_count)
    UI-->>User: Render topic summary + Export .md / .json / Print PDF
```

### Figure 3.8: Entity-Relationship (E-R) Diagram
```mermaid
erDiagram
    ORGANISATIONS ||--o{ ORGANISATION_MEMBERSHIPS : contains
    USERS ||--o{ ORGANISATION_MEMBERSHIPS : belongs_to
    ORGANISATIONS ||--o{ WORKSPACES : owns
    WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : has
    USERS ||--o{ WORKSPACE_MEMBERSHIPS : member_of
    ORGANISATIONS ||--o{ DOCUMENTS : scopes
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : indexed_into
    DOCUMENTS ||--o{ DOCUMENT_SUMMARIES : summarized_as
    DOCUMENTS ||--o{ DOCUMENT_ACCESS_POLICIES : governed_by
    DOCUMENTS ||--o| DOCUMENT_STRUCTURES : parsed_into
    DOCUMENTS ||--o{ PROCESSING_JOBS : tracked_by
    USERS ||--o{ CONVERSATIONS : owns
    CONVERSATIONS ||--o{ MESSAGES : contains
    MESSAGES ||--o{ FEEDBACKS : rated_by
    ORGANISATIONS ||--o{ AUDIT_LOGS : records
```
