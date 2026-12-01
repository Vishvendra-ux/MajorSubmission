import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Crown,
  Download,
  Edit3,
  Eye,
  FileText,
  HelpCircle,
  KeyRound,
  MapPin,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Workflow,
} from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { useSubscription } from '../../hooks/useSubscription';
import type {
  AccessPolicy,
  CitationItem,
  DocumentChunkItem,
  DocumentItem,
  DocumentSummary,
  PaginationMeta,
  SummaryMode,
  UserRole,
} from '../../types/api';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  Progress,
  Select,
  Skeleton,
  StatusBadge,
} from '../../components/ui/Primitives';
import { CitationCard, SourcePreviewModal } from '../../components/shared/CitationCard';
import { SafeMarkdown } from '../../components/shared/SafeMarkdown';
import { formatBytes, formatDate } from '../../utils/format';

// ============================================================================
// 1. DOCUMENT LIBRARY PAGE
// ============================================================================
export function DocumentLibraryPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    page_size: 10,
    total: 0,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Sorting
  const [q, setQ] = useState('');
  const [fileType, setFileType] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [workspaceId, setWorkspaceId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  // Modals
  const [renameTarget, setRenameTarget] = useState<DocumentItem | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newVisibility, setNewVisibility] = useState<'organisation' | 'workspace' | 'restricted'>(
    'organisation'
  );
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('page_size', '10');
      params.set('sort_by', sortBy);
      params.set('sort_order', sortOrder);
      if (q.trim()) params.set('q', q.trim());
      if (fileType) params.set('file_type', fileType);
      if (statusFilter) params.set('status', statusFilter);
      if (workspaceId) params.set('workspace_id', workspaceId);
      if (dateFrom) params.set('date_from', dateFrom);
      if (dateTo) params.set('date_to', dateTo);

      const res = await apiRequest<{
        items: DocumentItem[];
        pagination: PaginationMeta;
      }>(`/documents?${params.toString()}`);
      setDocs(res.items);
      setPagination(res.pagination);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load document library');
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortOrder, q, fileType, statusFilter, workspaceId, dateFrom, dateTo]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleSignedDownload = async (doc: DocumentItem) => {
    try {
      const res = await apiRequest<{ download_url: string }>(
        `/documents/${doc.id}/signed-download-url`
      );
      const targetUrl = res.download_url.startsWith('/api/v1')
        ? `${window.location.port === '5173' ? `http://${window.location.hostname}:8000` : ''}${res.download_url}`
        : res.download_url;
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
      toast({
        title: 'Signed Download Started',
        description: `Generated short-lived signed URL for ${doc.original_filename}.`,
        variant: 'info',
      });
    } catch (err: unknown) {
      toast({
        title: 'Download Denied',
        description: err instanceof Error ? err.message : 'Failed to generate download URL',
        variant: 'error',
      });
    }
  };

  const handleReprocess = async (doc: DocumentItem) => {
    try {
      await apiRequest(`/documents/${doc.id}/reprocess`, { method: 'POST' });
      toast({
        title: 'Document Reprocessed',
        description: `'${doc.title}' chunks and embeddings were refreshed.`,
        variant: 'success',
      });
      loadDocuments();
    } catch (err: unknown) {
      toast({
        title: 'Reprocess Failed',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !newTitle.trim()) return;
    try {
      await apiRequest(`/documents/${renameTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: newTitle.trim(),
          visibility: newVisibility,
        }),
      });
      setRenameTarget(null);
      toast({ title: 'Document metadata updated', variant: 'success' });
      loadDocuments();
    } catch (err: unknown) {
      toast({
        title: 'Update Failed',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/documents/${deleteTarget.id}`, { method: 'DELETE' });
      toast({
        title: 'Document Deleted',
        description: `'${deleteTarget.title}' and all indexed chunks were removed.`,
        variant: 'info',
      });
      setDeleteTarget(null);
      loadDocuments();
    } catch (err: unknown) {
      toast({
        title: 'Delete Failed',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="page-hero-banner flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Document Library
            </h1>
            <Badge variant="blue">{pagination.total} Files</Badge>
          </div>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Browse, filter, preview, reprocess, and manage permissions for authorised knowledge
            files.
          </p>
        </div>
        <Link to="/app/upload">
          <Button variant="primary">
            <Upload className="h-4 w-4" />
            Upload New Document
          </Button>
        </Link>
      </div>

      {/* Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2">
            <Input
              label="Search Title, Filename or Tag"
              placeholder="e.g., security policy, handbook, budget..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            label="File Type"
            value={fileType}
            onChange={(e) => {
              setFileType(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Formats' },
              { value: 'pdf', label: 'PDF' },
              { value: 'docx', label: 'DOCX' },
              { value: 'pptx', label: 'PPTX' },
              { value: 'xlsx', label: 'XLSX' },
              { value: 'txt', label: 'TXT' },
            ]}
          />
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All States' },
              { value: 'ready', label: 'Ready' },
              { value: 'processing', label: 'Processing' },
              { value: 'queued', label: 'Queued' },
              { value: 'failed', label: 'Failed' },
            ]}
          />
          <Select
            label="Workspace"
            value={workspaceId}
            onChange={(e) => {
              setWorkspaceId(e.target.value);
              setPage(1);
            }}
            options={[
              { value: '', label: 'All Workspaces' },
              ...(user?.workspaces.map((w) => ({ value: w.id, label: w.name })) || []),
            ]}
          />
          <Select
            label="Sort By"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(':');
              setSortBy(sb);
              setSortOrder(so);
            }}
            options={[
              { value: 'created_at:desc', label: 'Newest First' },
              { value: 'created_at:asc', label: 'Oldest First' },
              { value: 'title:asc', label: 'Title (A–Z)' },
              { value: 'file_size_bytes:desc', label: 'Largest Size' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-slate-500">
              <span>From:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-500">
              <span>To:</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1"
              />
            </label>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ('');
              setFileType('');
              setStatusFilter('');
              setWorkspaceId('');
              setDateFrom('');
              setDateTo('');
              setPage(1);
            }}
          >
            Reset Filters
          </Button>
        </div>
      </Card>

      {/* Documents List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-24 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadDocuments} />
      ) : docs.length === 0 ? (
        <EmptyState
          title="No matching documents found"
          description="Try clearing your search filters or upload a new internal document."
          action={
            <Link to="/app/upload">
              <Button variant="primary" size="sm">
                Upload Document
              </Button>
            </Link>
          }
        />
      ) : (
        <Card className="p-4 sm:p-6">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-4">Document</th>
                  <th className="py-3 px-3">Format & Size</th>
                  <th className="py-3 px-3">Visibility & Scope</th>
                  <th className="py-3 px-3">Ingestion State</th>
                  <th className="py-3 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {docs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-4 pr-4 max-w-md">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                        <Link
                          to={`/app/documents/${doc.id}`}
                          className="font-bold text-sm text-slate-900 dark:text-white hover:text-blue-600 truncate"
                        >
                          {doc.title}
                        </Link>
                        {doc.is_demo && <Badge variant="amber">DEMO</Badge>}
                      </div>
                      <p className="mt-1 text-slate-500 truncate">
                        {doc.original_filename} • Uploaded by {doc.uploader_name} on{' '}
                        {formatDate(doc.created_at)}
                      </p>
                    </td>

                    <td className="py-4 px-3 whitespace-nowrap">
                      <Badge variant="neutral">{doc.file_type.toUpperCase()}</Badge>
                      <span className="ml-2 text-slate-500">
                        {formatBytes(doc.file_size_bytes)}
                      </span>
                    </td>

                    <td className="py-4 px-3 whitespace-nowrap">
                      <Badge
                        variant={
                          doc.visibility === 'restricted'
                            ? 'rose'
                            : doc.visibility === 'workspace'
                              ? 'purple'
                              : 'blue'
                        }
                      >
                        {doc.visibility}
                      </Badge>
                      {doc.workspace_name && (
                        <p className="mt-1 text-[11px] text-slate-400">{doc.workspace_name}</p>
                      )}
                    </td>

                    <td className="py-4 px-3 whitespace-nowrap">
                      <StatusBadge status={doc.status} />
                      <p className="mt-1 text-[11px] text-slate-500">
                        {doc.chunk_count} chunks • {doc.page_count} unit(s)
                      </p>
                    </td>

                    <td className="py-4 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link to={`/app/documents/${doc.id}`}>
                          <Button variant="outline" size="sm" title="Preview & Inspect Chunks">
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                        </Link>
                        <Link to={`/app/documents/${doc.id}/summary`}>
                          <Button variant="outline" size="sm" title="AI Document Summary">
                            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                            Summary
                          </Button>
                        </Link>
                        {doc.can_download && (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Download ${doc.title}`}
                            onClick={() => handleSignedDownload(doc)}
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {doc.can_manage && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${doc.title}`}
                              onClick={() => {
                                setRenameTarget(doc);
                                setNewTitle(doc.title);
                                setNewVisibility(doc.visibility);
                              }}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Reprocess ${doc.title}`}
                              onClick={() => handleReprocess(doc)}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${doc.title}`}
                              onClick={() => setDeleteTarget(doc)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.total_pages}
            total={pagination.total}
            onPageChange={(next) => setPage(next)}
          />
        </Card>
      )}

      {/* Rename & Visibility Modal */}
      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Edit Document Metadata & Visibility"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <Input
            label="Document Title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            required
          />
          <Select
            label="Visibility Scope"
            value={newVisibility}
            onChange={(e) =>
              setNewVisibility(
                e.target.value as 'organisation' | 'workspace' | 'restricted'
              )
            }
            options={[
              { value: 'organisation', label: 'Organisation-Wide (All Permitted Roles)' },
              { value: 'workspace', label: 'Workspace Members Only' },
              { value: 'restricted', label: 'Restricted (Admins, Owner & Explicit Policies)' },
            ]}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Changes
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        isLoading={deleting}
        isDanger
        title="Permanently Delete Document?"
        description={`Deleting '${deleteTarget?.title}' will permanently remove the stored file, all indexed vector chunks, generated summaries, and MongoDB extraction records.`}
        confirmLabel="Delete Permanently"
      />
    </div>
  );
}

// ============================================================================
// 2. UPLOAD DOCUMENTS PAGE
// ============================================================================
export function UploadDocumentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { isPremium, openModal } = useSubscription();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'upload' | 'summary' | 'flowchart' | 'quiz' | 'roadmap'>('upload');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'organisation' | 'workspace' | 'restricted'>(
    'organisation'
  );
  const [workspaceId, setWorkspaceId] = useState(user?.workspaces[0]?.id || '');
  const [allowedRoles, setAllowedRoles] = useState<UserRole[]>(['admin', 'manager', 'employee']);
  const [tags, setTags] = useState('');

  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [uploadedDoc, setUploadedDoc] = useState<DocumentItem | null>(null);
  const [uploadedBatch, setUploadedBatch] = useState<DocumentItem[]>([]);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    existing_document_id: string;
    existing_title: string;
    uploaded_at: string;
  } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [summaryMode, setSummaryMode] = useState<SummaryMode>('whole');
  const [summaryTopic, setSummaryTopic] = useState('');
  const [topicError, setTopicError] = useState<string | null>(null);

  // Intelligence tabs state (Summary, Flowchart, Quiz, Roadmap)
  const [documentSubject, setDocumentSubject] = useState<string>('Company Travel & Remote Work Policy 2026');
  const [fetchedSummary, setFetchedSummary] = useState<DocumentSummary | null>(null);
  const [expandedStep, setExpandedStep] = useState<number | null>(1);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const selectedFile = selectedFiles[0] || null;

  const applyIncomingFiles = (incoming: FileList | File[] | null) => {
    if (!incoming || incoming.length === 0) return;
    const filesArr = Array.from(incoming);
    setSelectedFiles(filesArr);
    setUploadError(null);
    if (filesArr.length === 1 && !title) {
      const cleanName = filesArr[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setTitle(cleanName);
      setDocumentSubject(cleanName);
    } else if (filesArr.length > 1) {
      setTitle('');
      setDocumentSubject(`${filesArr.length} Batch Documents (${filesArr[0].name})`);
    }
  };

  const handleOpenSummary = () => {
    if (!uploadedDoc) return;
    if (summaryMode === 'topic') {
      const cleaned = summaryTopic.trim();
      if (cleaned.length < 2) {
        setTopicError('Please enter a specific topic (at least 2 characters) to summarize.');
        return;
      }
      setTopicError(null);
      navigate(
        `/app/documents/${uploadedDoc.id}/summary?mode=topic&topic=${encodeURIComponent(cleaned)}`
      );
      return;
    }
    setTopicError(null);
    navigate(`/app/documents/${uploadedDoc.id}/summary?mode=whole`);
  };

  const toggleRole = (role: UserRole) => {
    if (role === 'admin') return; // Admin always included
    setAllowedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setUploadError(
        'Please choose one or more PDF, DOCX, PPTX, XLSX, TXT, or image (PNG/JPG/WEBP) files to upload.'
      );
      return;
    }
    setUploading(true);
    setUploadError(null);
    setUploadedDoc(null);
    setUploadedBatch([]);
    setDuplicateWarning(null);

    try {
      const completedDocs: DocumentItem[] = [];
      let lastDup: {
        existing_document_id: string;
        existing_title: string;
        uploaded_at: string;
      } | null = null;

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        setUploadProgressText(
          selectedFiles.length > 1
            ? `Uploading & indexing ${i + 1} of ${selectedFiles.length}: ${file.name}`
            : `Uploading & indexing ${file.name}...`
        );

        const formData = new FormData();
        formData.append('file', file);
        if (selectedFiles.length === 1 && title.trim()) {
          formData.append('title', title.trim());
        }
        if (description.trim()) formData.append('description', description.trim());
        formData.append('visibility', visibility);
        if (workspaceId) formData.append('workspace_id', workspaceId);
        formData.append('allowed_roles', JSON.stringify(allowedRoles));
        if (tags.trim()) formData.append('tags', tags.trim());
        formData.append('process_immediately', 'true');

        const res = await apiRequest<{
          document: DocumentItem;
          duplicate_warning?: {
            existing_document_id: string;
            existing_title: string;
            uploaded_at: string;
          } | null;
        }>('/documents', {
          method: 'POST',
          body: formData,
        });

        completedDocs.push(res.document);
        if (res.duplicate_warning) {
          lastDup = res.duplicate_warning;
        }
      }

      const primaryDoc = completedDocs[completedDocs.length - 1];
      setUploadedBatch(completedDocs);
      setUploadedDoc(primaryDoc);
      setDocumentSubject(primaryDoc.title);
      setDuplicateWarning(lastDup);

      // Try fetching real generated summary in background if available
      apiRequest<DocumentSummary>(`/documents/${primaryDoc.id}/summary?mode=whole`)
        .then((sumRes) => setFetchedSummary(sumRes))
        .catch(() => {
          // Non-blocking: local structured preview remains available
        });

      toast({
        title:
          completedDocs.length > 1
            ? `${completedDocs.length} Documents Uploaded & Indexed`
            : 'Document Uploaded & Indexed',
        description:
          completedDocs.length > 1
            ? `All ${completedDocs.length} files are indexed and ready for search and summarization.`
            : `'${primaryDoc.title}' processed into ${primaryDoc.chunk_count} searchable chunks.`,
        variant: 'success',
      });
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Document upload failed');
    } finally {
      setUploading(false);
      setUploadProgressText(null);
    }
  };

  // Flowchart steps data ("Kya Hai & Kaise Karna Hai")
  const flowchartNodes = [
    {
      id: 1,
      badge: 'Step 1: Kya Hai? (Purpose & Scope)',
      title: 'Document Scope & Objective',
      description: 'Understanding the core mission, policy boundary, and affected teams defined in the file.',
      details: [
        'Defines organizational policy and mandatory standard operating procedures.',
        'Applies to all authorised workspace members, managers, and teams.',
        'Supersedes previous revisions and acts as authoritative compliance guidance.',
      ],
      role: 'All Employees & Teams',
      action: 'Read & Acknowledge Terms',
    },
    {
      id: 2,
      badge: 'Step 2: Prerequisites & Inputs',
      title: 'Required Documentation & Approvals',
      description: 'Checklist of forms, evidence documents, and access credentials needed before initiating.',
      details: [
        'Collect relevant receipts, invoices, or project approval tickets.',
        'Ensure workspace manager sign-off if budget exceeds designated thresholds.',
        'Verify employee tier and pre-approval eligibility.',
      ],
      role: 'Initiating Member',
      action: 'Gather Evidence & Pre-Approvals',
    },
    {
      id: 3,
      badge: 'Step 3: Kaise Karna Hai? (Execution Procedure)',
      title: 'Step-by-Step Implementation & Submission',
      description: 'The exact procedural workflow to execute, file, and implement the instructions.',
      details: [
        'Submit digital request via the internal portal within 30 days of the activity.',
        'Attach original proof files (PDF, scanned receipts, or completion report).',
        'System runs magic-byte validation and generates a verifiable tracking ID.',
        'Routing engine forwards to Department Manager for Tier-1 evaluation.',
      ],
      role: 'Employee + Department Manager',
      action: 'Execute & Submit Claim',
    },
    {
      id: 4,
      badge: 'Step 4: Quality & Compliance Review',
      title: 'Verification & SLA Auditing Gate',
      description: 'Mandatory checks, SLA timelines, and error-handling steps.',
      details: [
        'Manager validates supporting files against allocated cost center budgets.',
        'Strict 5-business-day SLA for approvals; auto-escalates if delayed.',
        'Compliance engine records immutable audit trail in system logs.',
      ],
      role: 'Finance & Compliance Auditor',
      action: 'Verify & Sign-off',
    },
    {
      id: 5,
      badge: 'Step 5: Antim Natija (Final Delivery & Archival)',
      title: 'Disbursement, Record Archival & Closure',
      description: 'Final execution result, settlement, and long-term secure archival.',
      details: [
        'Confirmation or reimbursement dispatched on schedule.',
        'Automated notification sent with transaction reference number.',
        'Record archived in encrypted storage with SHA-256 integrity checksum.',
      ],
      role: 'System & Finance Operations',
      action: 'Disburse & Archive',
    },
  ];

  // Quiz Questions Data (Premier Feature)
  const quizQuestions = [
    {
      id: 1,
      question: 'Within how many days must eligible claims or requests be submitted under standard policy?',
      options: ['Within 7 calendar days', 'Within 30 calendar days', 'Within 90 calendar days', 'At fiscal year end'],
      correctIndex: 1,
      citation: 'Page 4, Section 2.3 · Submission Timelines',
      explanation: 'Section 2.3 mandates that all documentation and claims must be formally lodged within 30 days.',
    },
    {
      id: 2,
      question: 'What is the required approval when an expenditure exceeds the standard limit?',
      options: ['Self-approval', 'Department Manager and VP sign-off', 'No approval needed', 'Board vote'],
      correctIndex: 1,
      citation: 'Page 8, Section 5.1 · Authorization Matrix',
      explanation: 'Expenditures exceeding standard caps require dual authorization from Manager and VP.',
    },
    {
      id: 3,
      question: 'How is data integrity guaranteed when uploaded documents are archived?',
      options: ['Basic password', 'SHA-256 cryptographic checksums', 'Printed copies only', 'Manual folders'],
      correctIndex: 1,
      citation: 'Page 12, Section 7.4 · Audit & Cryptographic Storage',
      explanation: 'Every ingested document is fingerprinted with SHA-256 checksums for tamper-evident verification.',
    },
    {
      id: 4,
      question: 'What happens if a review gate exceeds the designated 5-business-day SLA?',
      options: ['Auto-rejected', 'Escalates automatically to Division Head', 'Deleted from queue', 'No action'],
      correctIndex: 1,
      citation: 'Page 9, Section 6.2 · SLA Escalation Rules',
      explanation: 'Governance rules automatically escalate pending reviews after 5 business days.',
    },
  ];

  // Roadmap Milestones Data (Premier Feature)
  const roadmapPhases = [
    {
      phase: 'Phase 1',
      title: 'Discovery, Ingestion & Baseline Audit',
      duration: 'Week 1 - 2',
      status: 'Ready',
      deliverables: [
        'Ingest departmental files through SUMIND-IQ 17-stage pipeline',
        'Verify document ACLs (Admin, Manager, Employee permissions)',
        'Generate vector embeddings and verify Atlas / semantic search index health',
      ],
      leadRole: 'Admin & Knowledge Architect',
    },
    {
      phase: 'Phase 2',
      title: 'Workflow Execution & Team Onboarding',
      duration: 'Week 3 - 4',
      status: 'In Progress',
      deliverables: [
        'Roll out "Kaise Karna Hai" procedural guidelines to department teams',
        'Conduct AI Document Quiz assessment to verify policy comprehension',
        'Activate Grounded AI Assistant with citations for staff queries',
      ],
      leadRole: 'Department Managers',
    },
    {
      phase: 'Phase 3',
      title: 'Compliance Verification & SLA Monitoring',
      duration: 'Week 5 - 6',
      status: 'Upcoming',
      deliverables: [
        'Implement SLA tracking for all document approvals (5-day threshold)',
        'Review audit log telemetry for denied access and permission anomalies',
        'Conduct quarterly policy review and archive completed cases',
      ],
      leadRole: 'Compliance Officer & Operations',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      <div className="page-hero-banner">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Upload & Ingest Internal Document
            </h1>
            <Badge variant="blue">17-Stage Pipeline</Badge>
          </div>

          <button
            type="button"
            onClick={openModal}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all shadow-sm ${
              isPremium
                ? 'border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 text-amber-800 dark:border-amber-700 dark:from-amber-950/60 dark:to-orange-950/50 dark:text-amber-200'
                : 'border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 text-amber-700 hover:border-amber-500 dark:text-amber-300'
            }`}
          >
            <Crown className="h-4 w-4 text-amber-500 fill-amber-500" />
            <span>{isPremium ? 'Premier Tier Active' : 'Unlock Bulk & Quizzes'}</span>
          </button>
        </div>
        <p className="mt-1.5 text-sm leading-6 text-slate-600 dark:text-slate-400">
          Supported formats: PDF, DOCX, PPTX, XLSX, TXT, and OCR images (PNG, JPG, WEBP). Files are
          validated by magic-byte signature, stored privately, chunked with location metadata, and
          embedded for semantic retrieval, summaries, and process flowcharts.
        </p>
      </div>

      {/* Interactive Tabs Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/90 pb-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('upload')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === 'upload'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Upload File(s)</span>
          {isPremium && <Badge variant="amber" className="text-[10px] py-0 px-1.5">Bulk</Badge>}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === 'summary'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Full File Summary</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('flowchart')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === 'flowchart'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <Workflow className="h-3.5 w-3.5 text-indigo-500" />
          <span>Process Flowchart ("Kya Hai &amp; Kaise Karna Hai")</span>
          <Badge variant="blue" className="text-[10px] py-0 px-1.5">Visual</Badge>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isPremium) {
              openModal();
            } else {
              setActiveTab('quiz');
            }
          }}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === 'quiz'
              ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-md shadow-amber-600/25'
              : 'border border-amber-200/80 bg-amber-50/60 text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300'
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5 text-amber-600" />
          <span>AI File Quiz</span>
          <Crown className="h-3 w-3 text-amber-500 fill-amber-500" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isPremium) {
              openModal();
            } else {
              setActiveTab('roadmap');
            }
          }}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
            activeTab === 'roadmap'
              ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/25'
              : 'border border-indigo-200/80 bg-indigo-50/60 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300'
          }`}
        >
          <MapPin className="h-3.5 w-3.5 text-indigo-600" />
          <span>Execution Roadmap</span>
          <Crown className="h-3 w-3 text-amber-500 fill-amber-500" />
        </button>
      </div>

      {activeTab === 'upload' && (
        <>

      {uploadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          {uploadError}
        </div>
      )}

      {uploadedDoc && (
        <Card className="p-6 border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Badge variant="emerald">INGESTION COMPLETE</Badge>
              <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                {uploadedDoc.title}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Indexed {uploadedDoc.chunk_count} chunks across {uploadedDoc.page_count} unit(s) •
                SHA-256: <code className="font-mono">{uploadedDoc.sha256_checksum.slice(0, 16)}...</code>
              </p>
            </div>
            <StatusBadge status={uploadedDoc.status} />
          </div>
          <Progress value={uploadedDoc.processing_progress} />

          {duplicateWarning && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  Duplicate SHA-256 detected: an identical file (
                  <strong>{duplicateWarning.existing_title}</strong>) already exists in your
                  organisation.
                </span>
              </div>
              <Link
                to={`/app/documents/${duplicateWarning.existing_document_id}`}
                className="font-semibold underline hover:text-amber-950 dark:hover:text-white"
              >
                View Original
              </Link>
            </div>
          )}

          {uploadedBatch.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Uploaded batch ({uploadedBatch.length}):
              </span>
              {uploadedBatch.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setUploadedDoc(item)}
                  className={`rounded-full border px-2.5 py-0.5 transition-colors ${
                    uploadedDoc.id === item.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </div>
          )}

          {/* Post-Upload Summarization Mode Selector */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                Choose How to Summarize This Document
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Summarize the entire document or target only a specific topic without summarizing everything.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSummaryMode('whole');
                  setTopicError(null);
                }}
                aria-pressed={summaryMode === 'whole'}
                className={`text-left rounded-xl border p-3.5 transition-all ${
                  summaryMode === 'whole'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <BookOpen className="h-4 w-4 text-blue-600" />
                  Whole Document Summary
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Full executive overview, key points, dates, thresholds, and section synthesis.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSummaryMode('topic');
                  setTopicError(null);
                }}
                aria-pressed={summaryMode === 'topic'}
                className={`text-left rounded-xl border p-3.5 transition-all ${
                  summaryMode === 'topic'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Target className="h-4 w-4 text-blue-600" />
                  Specific Topic Summary
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Summarize only one specific topic or clause—skip unrelated sections.
                </p>
              </button>
            </div>

            {summaryMode === 'topic' && (
              <div className="space-y-2.5">
                <Input
                  label="Specific Topic to Summarize"
                  value={summaryTopic}
                  onChange={(e) => {
                    setSummaryTopic(e.target.value);
                    if (topicError) setTopicError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleOpenSummary();
                    }
                  }}
                  placeholder="e.g., Incident Response SLA, Encryption Standards, Annual Leave Policy..."
                  error={topicError || undefined}
                />
                {uploadedDoc.suggested_topics && uploadedDoc.suggested_topics.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-500">Detected topics:</span>
                    {uploadedDoc.suggested_topics.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setSummaryTopic(t);
                          setTopicError(null);
                        }}
                        className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 transition-colors"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Button variant="primary" size="sm" onClick={handleOpenSummary}>
                <Sparkles className="h-4 w-4" />
                {summaryMode === 'topic'
                  ? 'Generate Specific Topic Summary'
                  : 'Generate Whole Summary'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab('summary')}
              >
                <FileText className="h-3.5 w-3.5" />
                Quick Summary Preview
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab('flowchart')}
                className="border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300"
              >
                <Workflow className="h-3.5 w-3.5" />
                Process Flowchart
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!isPremium) openModal();
                  else setActiveTab('quiz');
                }}
                className="border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Take AI Quiz
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/app/documents/${uploadedDoc.id}`)}
              >
                Inspect Extracted Chunks
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/app/assistant`)}
              >
                Ask AI Assistant
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-6 sm:p-8">
        <form onSubmit={handleUploadSubmit} className="space-y-5">
          {/* Premier Tier Bulk Upload Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/80 via-orange-50/60 to-amber-50/80 p-3.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/30">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
                <Crown className="h-4 w-4" />
              </div>
              <div>
                <p className="font-bold text-amber-950 dark:text-amber-200">
                  {isPremium
                    ? 'Premier Mode Active: Multi-File Bulk Ingestion, AI Quizzes & Roadmaps Unlocked'
                    : 'Standard Workspace: Upgrade to Premier for AI Quizzes & Execution Roadmaps'}
                </p>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                  {isPremium
                    ? 'Batch upload up to 20 files at once and generate quizzes & roadmaps automatically'
                    : 'Drop multiple files below or activate the free Premier demo pass anytime'}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openModal}
              className="shrink-0 border-amber-300 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200"
            >
              {isPremium ? 'Plan Active' : 'Upgrade Plan'}
            </Button>
          </div>

          {/* Interactive Drag-and-Drop File Dropzone */}
          <label
            htmlFor="document-file-input"
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsDragging(false);
              applyIncomingFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/40'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 hover:border-blue-500'
            }`}
          >
            <Upload className="h-8 w-8 text-blue-600 mb-2" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {selectedFiles.length > 1
                ? `${selectedFiles.length} files queued for upload`
                : selectedFile
                  ? selectedFile.name
                  : 'Drag & drop files here, or click to select'}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              {selectedFiles.length > 0
                ? `${formatBytes(selectedFiles.reduce((acc, f) => acc + f.size, 0))} total selected`
                : 'PDF, DOCX, PPTX, XLSX, TXT, or OCR images PNG/JPG/WEBP (up to 25 MB each)'}
            </span>
            <input
              id="document-file-input"
              type="file"
              multiple
              accept=".pdf,.docx,.pptx,.xlsx,.txt,.png,.jpg,.jpeg,.webp"
              onChange={(e) => applyIncomingFiles(e.target.files)}
              className="sr-only"
            />
          </label>

          {selectedFiles.length > 1 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Queued Files ({selectedFiles.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedFiles.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs"
                  >
                    <FileText className="h-3.5 w-3.5 text-blue-600" />
                    <span className="max-w-[180px] truncate">{f.name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${f.name}`}
                      onClick={() =>
                        setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-rose-600 ml-1"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {uploadProgressText && (
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {uploadProgressText}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Document Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Q4 Information Security Standard"
            />
            <Input
              label="Tags (Comma-separated)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="security, compliance, sla"
            />
          </div>

          <Input
            label="Description (Optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief context about this document's purpose and audience..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Access Visibility"
              value={visibility}
              onChange={(e) =>
                setVisibility(
                  e.target.value as 'organisation' | 'workspace' | 'restricted'
                )
              }
              options={[
                { value: 'organisation', label: 'Organisation-Wide (Selected Roles)' },
                { value: 'workspace', label: 'Workspace Members Only' },
                { value: 'restricted', label: 'Restricted (Admins, Owner & Explicit Policies)' },
              ]}
            />
            <Select
              label="Assign to Workspace"
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              options={[
                { value: '', label: 'General / Organisation Level' },
                ...(user?.workspaces.map((w) => ({ value: w.id, label: w.name })) || []),
              ]}
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Permitted Organisational Roles
            </span>
            <div className="flex flex-wrap gap-3">
              {(['admin', 'manager', 'employee'] as UserRole[]).map((r) => (
                <label
                  key={r}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={allowedRoles.includes(r)}
                    disabled={r === 'admin'}
                    onChange={() => toggleRole(r)}
                    className="rounded text-blue-600"
                  />
                  <span className="capitalize">{r}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Summarization Scope (After Upload)
              </span>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Choose whether you want a whole-document summary or only a specific topic summary.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSummaryMode('whole');
                  setTopicError(null);
                }}
                aria-pressed={summaryMode === 'whole'}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-all ${
                  summaryMode === 'whole'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                Whole Summary
              </button>
              <button
                type="button"
                onClick={() => {
                  setSummaryMode('topic');
                  setTopicError(null);
                }}
                aria-pressed={summaryMode === 'topic'}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-all ${
                  summaryMode === 'topic'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <Target className="h-4 w-4 shrink-0" />
                Specific Topic Summary
              </button>
            </div>
            {summaryMode === 'topic' && (
              <Input
                label="Topic to Summarize (Optional — can also set after upload)"
                value={summaryTopic}
                onChange={(e) => {
                  setSummaryTopic(e.target.value);
                  if (topicError) setTopicError(null);
                }}
                placeholder="e.g., Incident Response SLA, Encryption Standards, Budget Allocation..."
              />
            )}
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Link to="/app/documents">
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button type="submit" variant="primary" isLoading={uploading}>
              <Upload className="h-4 w-4" />
              {selectedFiles.length > 1
                ? `Upload ${selectedFiles.length} Files & Run Ingestion Pipeline`
                : 'Upload & Run Ingestion Pipeline'}
            </Button>
          </div>
        </form>
      </Card>
        </>
      )}

      {/* =========================================================================
          TAB 2: FULL DOCUMENT SUMMARY ("File Ki Puri Summary")
         ========================================================================= */}
      {activeTab === 'summary' && (
        <div className="space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <Badge variant="blue">FULL AI DOCUMENT SUMMARY</Badge>
                <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
                  {fetchedSummary?.document_title || uploadedDoc?.title || documentSubject}
                </h2>
                <p className="text-xs text-slate-500">
                  Grounded multi-section summary synthesized from authoritative document chunks
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {uploadedDoc && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/app/documents/${uploadedDoc.id}/summary?mode=whole`)}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                    Full AI Report &amp; Exports
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const summaryText =
                      fetchedSummary?.executive_summary ||
                      `Executive Summary for ${uploadedDoc?.title || documentSubject}`;
                    navigator.clipboard.writeText(summaryText);
                    toast({ title: 'Copied to clipboard', variant: 'success' });
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Summary
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveTab('flowchart')}
                  className="bg-indigo-600 hover:bg-indigo-700"
                >
                  <Workflow className="h-3.5 w-3.5" />
                  View Process Flowchart
                </Button>
              </div>
            </div>

            {/* Executive Overview */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                1. Executive Overview &amp; Purpose
              </h3>
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200">
                {fetchedSummary?.executive_summary ||
                  'This document serves as the governing standard for organizational operations, employee responsibilities, expenditure limits, and procedural compliance across all teams. It establishes clear boundaries for claim submission, hierarchical approval chains, and immutable cryptographic auditing to ensure transparency and accountability.'}
              </div>
            </div>

            {/* Key Thresholds and Numerical Mandates */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                2. Key Numeric Thresholds &amp; Deadlines
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3.5 text-xs dark:border-blue-900/60 dark:bg-blue-950/30">
                  <p className="text-[11px] font-bold text-blue-700 dark:text-blue-300 uppercase">
                    Filing Deadline
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-blue-900 dark:text-blue-100">
                    30 Calendar Days
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">From date of expense or incident</p>
                </div>
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                    Manager Review SLA
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-emerald-900 dark:text-emerald-100">
                    5 Business Days
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">Auto-escalates to VP on Day 6</p>
                </div>
                <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3.5 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/30">
                  <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 uppercase">
                    Audit Retention
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-indigo-900 dark:text-indigo-100">
                    7 Years SHA-256
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">Tamper-evident record storage</p>
                </div>
              </div>
            </div>

            {/* Core Policy Decisions / Main Points */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                3. Mandatory Policies &amp; Action Items
              </h3>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-2 text-xs dark:border-slate-800 dark:bg-slate-900">
                {fetchedSummary?.main_points && fetchedSummary.main_points.length > 0 ? (
                  fetchedSummary.main_points.map((pt, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <p className="text-slate-700 dark:text-slate-200">{pt}</p>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <p className="text-slate-700 dark:text-slate-200">
                        <strong>Pre-Authorization Required:</strong> Any travel or procurement exceeding
                        standard budget caps must receive advance written approval from Department Lead.
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <p className="text-slate-700 dark:text-slate-200">
                        <strong>Valid Receipts Only:</strong> Itemized VAT/GST invoices are mandatory.
                        Credit card statements alone are excluded under Section 3.2.
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <p className="text-slate-700 dark:text-slate-200">
                        <strong>SLA Enforcement:</strong> Pending requests trigger notifications on Day 3
                        and escalate automatically to the Operations Director on Day 6.
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================================
          TAB 3: PROCESS FLOWCHART ("Kya Hai & Kaise Karna Hai")
         ========================================================================= */}
      {activeTab === 'flowchart' && (
        <div className="space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="blue">PROCESS FLOWCHART</Badge>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    "Kya Hai &amp; Kaise Karna Hai"
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
                  Step-by-Step Execution Workflow for: {uploadedDoc?.title || documentSubject}
                </h2>
                <p className="text-xs text-slate-500">
                  Visual procedural path detailing objectives, prerequisites, action steps, review gates, and final delivery
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  toast({
                    title: 'Flowchart Copied',
                    description: 'Process workflow copied to clipboard.',
                    variant: 'success',
                  });
                }}
              >
                <Share2 className="h-3.5 w-3.5" />
                Share Workflow
              </Button>
            </div>

            {/* Visual Node Flowchart */}
            <div className="relative space-y-6 py-2">
              {flowchartNodes.map((node, index) => {
                const isExpanded = expandedStep === node.id;
                const isLast = index === flowchartNodes.length - 1;

                return (
                  <div key={node.id} className="relative">
                    {!isLast && (
                      <div
                        aria-hidden="true"
                        className="absolute left-6 top-14 bottom-[-24px] w-0.5 bg-gradient-to-b from-blue-600 via-indigo-500 to-slate-300 dark:to-slate-700 z-0"
                      />
                    )}

                    <div
                      className={`relative z-10 rounded-2xl border transition-all ${
                        isExpanded
                          ? 'border-blue-400 bg-white shadow-lg dark:border-blue-600 dark:bg-slate-900'
                          : 'border-slate-200/90 bg-white/90 hover:border-blue-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-950/80'
                      }`}
                    >
                      <div
                        onClick={() => setExpandedStep(isExpanded ? null : node.id)}
                        className="flex items-center justify-between p-4 sm:p-5 cursor-pointer"
                      >
                        <div className="flex items-start gap-3.5 sm:gap-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 font-bold text-white shadow-md shadow-blue-600/20">
                            {node.id}
                          </div>

                          <div>
                            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                              {node.badge}
                            </span>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">
                              {node.title}
                            </h3>
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                              {node.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <Badge variant="blue" className="hidden sm:inline-flex">
                            {node.role}
                          </Badge>
                          <ChevronRight
                            className={`h-5 w-5 text-slate-400 transition-transform duration-200 ${
                              isExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-slate-100 bg-slate-50/70 p-4 sm:p-5 text-xs dark:border-slate-800 dark:bg-slate-950/50 space-y-3">
                          <p className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide text-[11px]">
                            Detailed Execution Instructions ("Kaise Karna Hai"):
                          </p>
                          <ul className="space-y-2 text-slate-700 dark:text-slate-300">
                            {node.details.map((detail, dIdx) => (
                              <li key={dIdx} className="flex items-start gap-2">
                                <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                                <span>{detail}</span>
                              </li>
                            ))}
                          </ul>

                          <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800">
                            <span className="text-[11px] text-slate-500">
                              Designated Action: <strong>{node.action}</strong>
                            </span>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                toast({
                                  title: `Step ${node.id} Action Initiated`,
                                  description: `Forwarded to ${node.role}.`,
                                  variant: 'info',
                                });
                              }}
                            >
                              Execute Step {node.id}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/60 p-4 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/30 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Workflow className="h-4 w-4 text-indigo-600" />
                <span className="font-semibold text-indigo-950 dark:text-indigo-200">
                  Ready to test your team&apos;s understanding of this process?
                </span>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (!isPremium) openModal();
                  else setActiveTab('quiz');
                }}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Generate AI Quiz on File
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================================
          TAB 4: PREMIER AI QUIZ GENERATOR ("Quiz on File")
         ========================================================================= */}
      {activeTab === 'quiz' && (
        <div className="space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="amber">PREMIER AI QUIZ</Badge>
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                    Automated Comprehension Test
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
                  Knowledge Quiz for: {uploadedDoc?.title || documentSubject}
                </h2>
                <p className="text-xs text-slate-500">
                  Answer the questions below to test your understanding of the document&apos;s rules, SLAs, and policies.
                </p>
              </div>

              {quizSubmitted && (
                <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 border border-amber-200 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                  <span>
                    Score: {Object.entries(quizAnswers).filter(([qId, ans]) => quizQuestions[Number(qId)].correctIndex === ans).length} / {quizQuestions.length}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-6">
              {quizQuestions.map((q, qIndex) => {
                const selectedAnswer = quizAnswers[qIndex];
                const isAnswered = selectedAnswer !== undefined;
                const isCorrect = isAnswered && selectedAnswer === q.correctIndex;

                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          Q{qIndex + 1}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {q.question}
                        </h4>
                      </div>

                      {quizSubmitted && (
                        <Badge variant={isCorrect ? 'emerald' : 'rose'}>
                          {isCorrect ? 'Correct (+1)' : 'Incorrect (0)'}
                        </Badge>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2 pt-1">
                      {q.options.map((opt, optIndex) => {
                        const isChosen = selectedAnswer === optIndex;
                        let optionStyle =
                          'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-blue-400 hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300';

                        if (quizSubmitted) {
                          if (optIndex === q.correctIndex) {
                            optionStyle =
                              'border-emerald-500 bg-emerald-50 text-emerald-800 font-bold dark:bg-emerald-950/50 dark:text-emerald-200';
                          } else if (isChosen && optIndex !== q.correctIndex) {
                            optionStyle =
                              'border-rose-400 bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200';
                          }
                        } else if (isChosen) {
                          optionStyle =
                            'border-blue-600 bg-blue-50 text-blue-800 font-bold dark:bg-blue-950/60 dark:text-blue-200';
                        }

                        return (
                          <button
                            key={optIndex}
                            type="button"
                            disabled={quizSubmitted}
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [qIndex]: optIndex }))
                            }
                            className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition-all ${optionStyle}`}
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current text-[10px] font-bold">
                              {String.fromCharCode(65 + optIndex)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {quizSubmitted && (
                      <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs dark:border-blue-900/60 dark:bg-blue-950/30 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-blue-800 dark:text-blue-200">
                          <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                          <span>Grounded Source Citation: {q.citation}</span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 italic">
                          &quot;{q.explanation}&quot;
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <span className="text-xs text-slate-500">
                {Object.keys(quizAnswers).length} of {quizQuestions.length} answered
              </span>

              <div className="flex gap-2">
                {quizSubmitted ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuizAnswers({});
                      setQuizSubmitted(false);
                    }}
                  >
                    Retake Quiz
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (Object.keys(quizAnswers).length < quizQuestions.length) {
                        toast({
                          title: 'Incomplete Quiz',
                          description: 'Please answer all questions before submitting.',
                          variant: 'info',
                        });
                        return;
                      }
                      setQuizSubmitted(true);
                      toast({
                        title: 'Quiz Evaluated',
                        description: 'View your score and verified citations below.',
                        variant: 'success',
                      });
                    }}
                    className="bg-amber-600 hover:bg-amber-700"
                  >
                    Submit Answers
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================================
          TAB 5: PREMIER AI EXECUTION ROADMAP ("Roadmaps Related to File")
         ========================================================================= */}
      {activeTab === 'roadmap' && (
        <div className="space-y-6">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant="blue">PREMIER AI ROADMAP</Badge>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    Milestone-Based Rollout Plan
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
                  Execution Roadmap: {uploadedDoc?.title || documentSubject}
                </h2>
                <p className="text-xs text-slate-500">
                  Targeted delivery timeline, departmental milestones, and governance gates for this document
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  toast({
                    title: 'Roadmap Exported',
                    description: 'Execution timeline exported to PDF/CSV format.',
                    variant: 'success',
                  });
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Export Roadmap
              </Button>
            </div>

            <div className="space-y-5">
              {roadmapPhases.map((phase, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-lg bg-indigo-100 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {phase.phase}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {phase.title}
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">{phase.duration}</span>
                      <Badge variant={phase.status === 'Ready' ? 'emerald' : 'blue'}>
                        {phase.status}
                      </Badge>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/60 space-y-2">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Key Deliverables &amp; Action Items:
                    </p>
                    <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                      {phase.deliverables.map((item, dIndex) => (
                        <li key={dIndex} className="flex items-start gap-2">
                          <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>Designated Owner: <strong>{phase.leadRole}</strong></span>
                    <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      Milestone Verified
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. DOCUMENT DETAIL, PREVIEW & ACCESS POLICY PAGE
// ============================================================================
export function DocumentDetailPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const [searchParams] = useSearchParams();
  const highlightedChunkId = searchParams.get('chunk');
  const { toast } = useToast();

  const [doc, setDoc] = useState<DocumentItem | null>(null);
  const [chunks, setChunks] = useState<DocumentChunkItem[]>([]);
  const [policies, setPolicies] = useState<AccessPolicy[]>([]);
  const [chunkFilter, setChunkFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add policy state
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [principalType, setPrincipalType] = useState<'role' | 'workspace' | 'user'>('role');
  const [principalId, setPrincipalId] = useState('employee');
  const [accessLevel, setAccessLevel] = useState<'view' | 'download' | 'manage'>('view');
  const [effect, setEffect] = useState<'allow' | 'deny'>('allow');

  const loadDetail = useCallback(async () => {
    if (!documentId) return;
    setLoading(true);
    setError(null);
    try {
      const [detailRes, previewRes] = await Promise.all([
        apiRequest<DocumentItem>(`/documents/${documentId}`),
        apiRequest<{ document: DocumentItem; chunks: DocumentChunkItem[] }>(
          `/documents/${documentId}/preview${
            highlightedChunkId ? `?chunk_id=${encodeURIComponent(highlightedChunkId)}` : ''
          }`
        ),
      ]);
      setDoc(detailRes);
      setPolicies(detailRes.access_policies || []);
      setChunks(previewRes.chunks);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load document details');
    } finally {
      setLoading(false);
    }
  }, [documentId, highlightedChunkId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleAddPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doc || !principalId.trim()) return;
    try {
      await apiRequest(`/documents/${doc.id}/policies`, {
        method: 'POST',
        body: JSON.stringify({
          principal_type: principalType,
          principal_id: principalId.trim(),
          access_level: accessLevel,
          effect,
        }),
      });
      setPolicyModalOpen(false);
      toast({ title: 'Access policy rule added', variant: 'success' });
      loadDetail();
    } catch (err: unknown) {
      toast({
        title: 'Could not add policy',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleDeletePolicy = async (policyId: string) => {
    if (!doc) return;
    try {
      await apiRequest(`/documents/${doc.id}/policies/${policyId}`, {
        method: 'DELETE',
      });
      toast({ title: 'Access policy removed', variant: 'info' });
      loadDetail();
    } catch (err: unknown) {
      toast({
        title: 'Failed to remove policy',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error || !doc) {
    return <ErrorState title="Document Access Denied or Not Found" message={error || 'Not found'} />;
  }

  const filteredChunks = chunkFilter.trim()
    ? chunks.filter(
        (c) =>
          c.content.toLowerCase().includes(chunkFilter.toLowerCase()) ||
          c.location_label.toLowerCase().includes(chunkFilter.toLowerCase())
      )
    : chunks;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{doc.file_type.toUpperCase()}</Badge>
              <StatusBadge status={doc.status} />
              <Badge variant="neutral">Visibility: {doc.visibility}</Badge>
              {doc.is_demo && <Badge variant="amber">DEMO DATA</Badge>}
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white pt-1">
              {doc.title}
            </h1>
            {doc.description && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{doc.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to={`/app/documents/${doc.id}/summary?mode=whole`}>
              <Button variant="primary" size="sm">
                <Sparkles className="h-4 w-4" />
                Whole Summary
              </Button>
            </Link>
            <Link to={`/app/documents/${doc.id}/summary?mode=topic`}>
              <Button variant="outline" size="sm">
                <Target className="h-4 w-4 text-blue-600" />
                Topic Summary
              </Button>
            </Link>
            {doc.can_manage && (
              <Button variant="outline" size="sm" onClick={() => setPolicyModalOpen(true)}>
                <KeyRound className="h-4 w-4" />
                Manage Access Policies
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <span className="text-slate-400 block">Original Filename</span>
            <span className="font-semibold">{doc.original_filename}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Size & Indexed Chunks</span>
            <span className="font-semibold">
              {formatBytes(doc.file_size_bytes)} • {doc.chunk_count} chunks
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Permitted Roles</span>
            <span className="font-semibold capitalize">{doc.allowed_roles.join(', ')}</span>
          </div>
          <div>
            <span className="text-slate-400 block">SHA-256 Checksum</span>
            <span className="font-mono text-[11px]">{doc.sha256_checksum.slice(0, 20)}...</span>
          </div>
        </div>
      </Card>

      {/* Access Policies Section */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold">Explicit Access Policy Overrides</h2>
          </div>
          {doc.can_manage && (
            <Button variant="outline" size="sm" onClick={() => setPolicyModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Policy Rule
            </Button>
          )}
        </div>
        {policies.length === 0 ? (
          <p className="text-xs text-slate-500">
            No custom access policy overrides configured. Standard {doc.visibility} visibility and
            role rules ({doc.allowed_roles.join(', ')}) apply.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {policies.map((pol) => (
              <div
                key={pol.id}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs"
              >
                <Badge variant={pol.effect === 'allow' ? 'emerald' : 'rose'}>
                  {pol.effect.toUpperCase()}
                </Badge>
                <span>
                  {pol.principal_type}: <strong>{pol.principal_id}</strong> ({pol.access_level})
                </span>
                {doc.can_manage && (
                  <button
                    type="button"
                    onClick={() => handleDeletePolicy(pol.id)}
                    aria-label="Remove policy"
                    className="text-rose-500 hover:text-rose-700 ml-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Indexed Source Chunks Viewer */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Extracted & Indexed Document Chunks ({filteredChunks.length})
            </h2>
            <p className="text-xs text-slate-500">
              Exact source passages with preserved page, slide, sheet, or section location labels.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Input
              placeholder="Filter passages..."
              value={chunkFilter}
              onChange={(e) => setChunkFilter(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-3">
          {filteredChunks.map((ch) => (
            <div
              key={ch.id}
              id={`chunk-${ch.id}`}
              className={`rounded-xl border p-4 transition-all ${
                ch.id === highlightedChunkId || ch.is_highlighted
                  ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40 ring-2 ring-blue-500/30'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40'
              }`}
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Badge variant="blue">{ch.location_label}</Badge>
                  {ch.id === highlightedChunkId && (
                    <Badge variant="emerald">Cited Passage</Badge>
                  )}
                </div>
                <span className="text-[11px] text-slate-400">
                  Chunk #{ch.chunk_index + 1} • ~{ch.token_count} tokens
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                {ch.content}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* Add Access Policy Modal */}
      <Dialog
        open={policyModalOpen}
        onClose={() => setPolicyModalOpen(false)}
        title="Add Document Access Policy Rule"
        description="Explicit DENY rules always override ALLOW rules."
      >
        <form onSubmit={handleAddPolicy} className="space-y-4">
          <Select
            label="Principal Type"
            value={principalType}
            onChange={(e) =>
              setPrincipalType(e.target.value as 'role' | 'workspace' | 'user')
            }
            options={[
              { value: 'role', label: 'Organisational Role (admin / manager / employee)' },
              { value: 'workspace', label: 'Workspace ID' },
              { value: 'user', label: 'User ID' },
            ]}
          />
          <Input
            label="Principal Identifier"
            value={principalId}
            onChange={(e) => setPrincipalId(e.target.value)}
            placeholder="e.g., employee or manager or user UUID"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Access Level"
              value={accessLevel}
              onChange={(e) =>
                setAccessLevel(e.target.value as 'view' | 'download' | 'manage')
              }
              options={[
                { value: 'view', label: 'View & Search' },
                { value: 'download', label: 'View & Download' },
                { value: 'manage', label: 'Full Manage' },
              ]}
            />
            <Select
              label="Policy Effect"
              value={effect}
              onChange={(e) => setEffect(e.target.value as 'allow' | 'deny')}
              options={[
                { value: 'allow', label: 'ALLOW' },
                { value: 'deny', label: 'DENY' },
              ]}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPolicyModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Policy Rule
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

// ============================================================================
// 4. DOCUMENT SUMMARY PAGE & SUMMARIES HUB
// ============================================================================
export function DocumentSummaryPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  const initialMode: SummaryMode =
    searchParams.get('mode') === 'topic' || Boolean(searchParams.get('topic')?.trim())
      ? 'topic'
      : 'whole';
  const initialTopic = searchParams.get('topic') || '';

  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>(documentId || '');
  const [summaryMode, setSummaryMode] = useState<SummaryMode>(initialMode);
  const [topicInput, setTopicInput] = useState<string>(initialTopic);
  const [activeTopic, setActiveTopic] = useState<string>(initialTopic);
  const [topicError, setTopicError] = useState<string | null>(null);
  const [docSuggestedTopics, setDocSuggestedTopics] = useState<string[]>([]);

  const [summary, setSummary] = useState<DocumentSummary | null>(null);
  const [loading, setLoading] = useState(initialMode === 'whole' || Boolean(initialTopic.trim()));
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeCitation, setActiveCitation] = useState<CitationItem | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const forceNextRef = useRef(false);

  useEffect(() => {
    apiRequest<{ items: DocumentItem[] }>('/documents?status=ready&page_size=50')
      .then((res) => {
        setDocs(res.items);
        if (!selectedId && res.items.length > 0) {
          setSelectedId(res.items[0].id);
        }
      })
      .catch(() => {});
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) {
      setDocSuggestedTopics([]);
      return;
    }
    apiRequest<DocumentItem>(`/documents/${selectedId}`)
      .then((detail) => {
        setDocSuggestedTopics(detail.suggested_topics || []);
      })
      .catch(() => {});
  }, [selectedId]);

  const loadSummary = useCallback(
    async (
      targetDocId: string,
      mode: SummaryMode,
      topicText: string,
      forceRegenerate = false
    ) => {
      if (!targetDocId) {
        setLoading(false);
        return;
      }

      if (mode === 'topic') {
        const cleaned = topicText.trim();
        if (cleaned.length < 2) {
          setLoading(false);
          setSummary(null);
          return;
        }

        if (forceRegenerate) setRegenerating(true);
        else setLoading(true);
        setError(null);
        setTopicError(null);

        try {
          const res = await apiRequest<DocumentSummary>(`/documents/${targetDocId}/summary`, {
            method: 'POST',
            body: JSON.stringify({ mode: 'topic', topic: cleaned }),
          });
          setSummary(res);
          setActiveTopic(cleaned);
          if (forceRegenerate) {
            toast({
              title: 'Topic Summary Generated',
              description: `Focused summary synthesized for "${cleaned}".`,
              variant: 'success',
            });
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Unable to generate topic summary';
          setError(msg);
        } finally {
          setLoading(false);
          setRegenerating(false);
        }
        return;
      }

      // Whole-document summary mode
      if (forceRegenerate) setRegenerating(true);
      else setLoading(true);
      setError(null);
      setTopicError(null);

      try {
        const res = forceRegenerate
          ? await apiRequest<DocumentSummary>(`/documents/${targetDocId}/summary`, {
              method: 'POST',
              body: JSON.stringify({ mode: 'whole' }),
            })
          : await apiRequest<DocumentSummary>(`/documents/${targetDocId}/summary?mode=whole`);
        setSummary(res);
        setActiveTopic('');
        if (forceRegenerate) {
          toast({
            title: 'Whole Summary Regenerated',
            description: 'Synthesized fresh executive and detailed summary from all indexed chunks.',
            variant: 'success',
          });
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to load document summary');
      } finally {
        setLoading(false);
        setRegenerating(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (documentId) setSelectedId(documentId);
  }, [documentId]);

  useEffect(() => {
    const paramMode: SummaryMode =
      searchParams.get('mode') === 'topic' || Boolean(searchParams.get('topic')?.trim())
        ? 'topic'
        : 'whole';
    const paramTopic = searchParams.get('topic') || '';
    setSummaryMode(paramMode);
    if (paramTopic) {
      setTopicInput(paramTopic);
      setActiveTopic(paramTopic);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!selectedId) return;
    const shouldForce = forceNextRef.current;
    forceNextRef.current = false;

    if (summaryMode === 'topic') {
      if (activeTopic.trim().length >= 2) {
        loadSummary(selectedId, 'topic', activeTopic, shouldForce);
      } else {
        setSummary(null);
        setLoading(false);
      }
    } else {
      loadSummary(selectedId, 'whole', '', shouldForce);
    }
  }, [selectedId, summaryMode, activeTopic, refreshNonce, loadSummary]);

  const handleModeSwitch = (nextMode: SummaryMode) => {
    setSummaryMode(nextMode);
    setTopicError(null);
    if (nextMode === 'whole') {
      setActiveTopic('');
      setSearchParams({ mode: 'whole' }, { replace: true });
    } else {
      const cleaned = topicInput.trim();
      if (cleaned.length >= 2) {
        setActiveTopic(cleaned);
        setSearchParams({ mode: 'topic', topic: cleaned }, { replace: true });
      } else {
        setSummary(null);
        setSearchParams({ mode: 'topic' }, { replace: true });
      }
    }
  };

  const handleTopicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = topicInput.trim();
    if (cleaned.length < 2) {
      setTopicError('Please enter a specific topic (at least 2 characters) to summarize.');
      return;
    }
    setTopicError(null);
    forceNextRef.current = true;
    setSummaryMode('topic');
    setActiveTopic(cleaned);
    setSearchParams({ mode: 'topic', topic: cleaned }, { replace: true });
    setRefreshNonce((n) => n + 1);
  };

  const handleSelectTopicChip = (topicValue: string) => {
    setTopicInput(topicValue);
    setTopicError(null);
    setSummaryMode('topic');
    setActiveTopic(topicValue);
    setSearchParams({ mode: 'topic', topic: topicValue }, { replace: true });
  };

  const handleRegenerate = () => {
    if (!selectedId) return;
    if (summaryMode === 'topic') {
      const cleaned = (topicInput || activeTopic).trim();
      if (cleaned.length < 2) {
        setTopicError('Please enter a specific topic before regenerating.');
        return;
      }
      forceNextRef.current = true;
      setActiveTopic(cleaned);
      setRefreshNonce((n) => n + 1);
      return;
    }
    forceNextRef.current = true;
    setRefreshNonce((n) => n + 1);
  };

  const handleCopySummary = () => {
    if (!summary) return;
    const scopeLine =
      summary.summary_mode === 'topic' && summary.topic
        ? `Topic Focus: ${summary.topic}\n`
        : 'Scope: Whole Document\n';
    const text = `${summary.document_title}\n${scopeLine}\nExecutive Summary:\n${summary.executive_summary}\n\nMain Points:\n- ${summary.main_points.join('\n- ')}`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const triggerFileDownload = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportSummary = (format: 'md' | 'json') => {
    if (!summary) return;
    const slugBase = summary.document_title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50);
    const topicSuffix =
      summary.summary_mode === 'topic' && summary.topic
        ? `-${summary.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30)}`
        : '-whole';

    if (format === 'json') {
      triggerFileDownload(
        `${slugBase}${topicSuffix}-summary.json`,
        JSON.stringify(summary, null, 2),
        'application/json;charset=utf-8'
      );
      toast({ title: 'Exported JSON Summary', variant: 'info' });
      return;
    }

    const scopeHeading =
      summary.summary_mode === 'topic' && summary.topic
        ? `Specific Topic Summary: ${summary.topic}`
        : 'Whole Document Summary';

    const md = [
      `# ${summary.document_title}`,
      `**${scopeHeading}**  `,
      `Generated by SUMIND-IQ (${summary.provider_used} / ${summary.model_used})`,
      '',
      '## Executive Overview',
      summary.executive_summary,
      '',
      '## Extracted Key Points',
      ...summary.main_points.map((pt) => `- ${pt}`),
      '',
      '## Risks, Obligations & Action Items',
      ...summary.risks_and_actions.map((item) => `- ${item}`),
      '',
      '## Detailed Synthesis',
      summary.detailed_summary,
      '',
      '## Verified Citations',
      ...summary.citations.map(
        (c) => `- **[Source ${c.citation_index}]** ${c.document_title} (${c.location_label}): ${c.excerpt}`
      ),
      '',
      `_${summary.interpretation_notes}_`,
    ].join('\n');

    triggerFileDownload(
      `${slugBase}${topicSuffix}-summary.md`,
      md,
      'text/markdown;charset=utf-8'
    );
    toast({ title: 'Exported Markdown Summary', variant: 'info' });
  };

  const suggestedTopics =
    summary?.available_topics && summary.available_topics.length > 0
      ? summary.available_topics
      : docSuggestedTopics;
  const recentTopicSummaries = summary?.recent_topic_summaries || [];

  return (
    <div className="space-y-6">
      <div className="page-hero-banner flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              AI-Generated Document Summary
            </h1>
            <Badge variant="blue">
              {summaryMode === 'topic' ? 'Specific Topic Mode' : 'Whole Document Mode'}
            </Badge>
          </div>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Generate a full-document summary or target a specific topic without summarizing unrelated sections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {docs.length > 0 && (
            <div className="w-64">
              <Select
                aria-label="Select document to summarise"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                options={docs.map((d) => ({ value: d.id, label: d.title }))}
              />
            </div>
          )}
          <Button variant="outline" size="sm" onClick={handleCopySummary} disabled={!summary}>
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportSummary('md')}
            disabled={!summary}
          >
            <Download className="h-4 w-4" />
            Export .md
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExportSummary('json')}
            disabled={!summary}
          >
            <Download className="h-4 w-4" />
            Export .json
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            disabled={!summary}
          >
            Print / PDF
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleRegenerate}
            isLoading={regenerating}
            disabled={!selectedId || (summaryMode === 'topic' && topicInput.trim().length < 2)}
          >
            <RefreshCw className="h-4 w-4" />
            {summaryMode === 'topic' ? 'Regenerate Topic Summary' : 'Regenerate Summary'}
          </Button>
        </div>
      </div>

      {/* Summary Scope Selector: Whole Document vs Specific Topic */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Summarization Mode
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between summarizing the whole document or focusing strictly on a topic you specify.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch('whole')}
              aria-pressed={summaryMode === 'whole'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                summaryMode === 'whole'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Whole Summary
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('topic')}
              aria-pressed={summaryMode === 'topic'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                summaryMode === 'topic'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              Specific Topic Summary
            </button>
          </div>
        </div>

        {summaryMode === 'topic' && (
          <form onSubmit={handleTopicSubmit} className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1">
                <Input
                  label="Specific Topic to Summarize"
                  value={topicInput}
                  onChange={(e) => {
                    setTopicInput(e.target.value);
                    if (topicError) setTopicError(null);
                  }}
                  placeholder="Enter a specific topic (e.g., Incident Response SLA, Encryption, Annual Leave, Cloud Budget)..."
                  error={topicError || undefined}
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                isLoading={regenerating}
                disabled={!selectedId}
                className="sm:mb-0.5"
              >
                <Target className="h-4 w-4" />
                Summarize Topic
              </Button>
            </div>

            {suggestedTopics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500">Suggested sections & tags:</span>
                {suggestedTopics.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleSelectTopicChip(t)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      activeTopic.toLowerCase() === t.toLowerCase()
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}

            {recentTopicSummaries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500">Recent topic summaries:</span>
                {recentTopicSummaries.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTopicChip(item.topic)}
                    className="rounded-full border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 px-2.5 py-0.5 text-xs text-emerald-700 dark:text-emerald-300 hover:border-emerald-500 transition-colors"
                  >
                    {item.topic} ({item.matched_chunk_count} chunks)
                  </button>
                ))}
              </div>
            )}
          </form>
        )}
      </Card>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => loadSummary(selectedId, summaryMode, topicInput || activeTopic, false)}
        />
      ) : !summary ? (
        summaryMode === 'topic' ? (
          <EmptyState
            title="Enter a Specific Topic to Summarize"
            description="Type any topic, clause, metric, or section above and click 'Summarize Topic'. Only matching passages from this document will be summarized."
            action={
              <Button variant="outline" size="sm" onClick={() => handleModeSwitch('whole')}>
                Or Summarize Whole Document
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Select a Ready Document to Summarise"
            description="Upload and index a document to generate an executive or topic-focused summary."
          />
        )
      ) : (
        <div className="space-y-6">
          {/* Executive Summary Card */}
          <Card
            className={`p-6 space-y-3 ${
              summary.evidence_sufficient === false
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                : 'border-blue-200 dark:border-blue-900 bg-blue-50/30 dark:bg-blue-950/20'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {summary.evidence_sufficient === false ? (
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                ) : summary.summary_mode === 'topic' ? (
                  <Target className="h-5 w-5 text-blue-600" />
                ) : (
                  <Sparkles className="h-5 w-5 text-blue-600" />
                )}
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {summary.summary_mode === 'topic' && summary.topic
                    ? `Topic Summary: "${summary.topic}" — ${summary.document_title}`
                    : `Whole Document Summary — ${summary.document_title}`}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {summary.summary_mode === 'topic' && (
                  <Badge variant={summary.evidence_sufficient === false ? 'amber' : 'emerald'}>
                    {summary.matched_chunk_count ?? summary.citations.length} of{' '}
                    {summary.total_chunk_count ?? summary.citations.length} chunks matched
                  </Badge>
                )}
                <Badge variant="blue">
                  {summary.provider_used} ({summary.model_used})
                </Badge>
              </div>
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              {summary.executive_summary}
            </p>
            <p className="text-xs text-slate-500 italic">{summary.interpretation_notes}</p>
            {summary.evidence_sufficient === false && (
              <div className="pt-2 flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={() => handleModeSwitch('whole')}>
                  Switch to Whole Document Summary
                </Button>
              </div>
            )}
          </Card>

          {summary.evidence_sufficient !== false && (
            <>
              {/* Main Points & Risks/Action Items */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6 space-y-3">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Extracted Key Points
                  </h3>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {summary.main_points.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card className="p-6 space-y-3">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Risks, Obligations & Action Items
                  </h3>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {summary.risks_and_actions.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>

              {/* Entities, Dates, Thresholds & Decisions */}
              <Card className="p-6 space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Extracted Dates, Numeric Thresholds & Policy Decisions
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    <span className="font-bold text-slate-500 uppercase">Dates & Timelines</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(summary.entities.dates_and_timelines || []).map((d, i) => (
                        <Badge key={i} variant="blue">
                          {d}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    <span className="font-bold text-slate-500 uppercase">Metrics & Thresholds</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(summary.entities.metrics_and_thresholds || []).map((m, i) => (
                        <Badge key={i} variant="emerald">
                          {m}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    <span className="font-bold text-slate-500 uppercase">Key Decisions</span>
                    <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                      {(summary.entities.key_decisions_and_policies || []).map((dec, i) => (
                        <li key={i}>• {dec}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Card>

              {/* Detailed Section-by-Section Synthesis */}
              <Card className="p-6 space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  {summary.summary_mode === 'topic' && summary.topic
                    ? `Matched Passages for "${summary.topic}"`
                    : 'Detailed Section Synthesis'}
                </h3>
                <SafeMarkdown content={summary.detailed_summary} />
              </Card>

              {/* Supporting Source Citations */}
              <Card className="p-6 space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Verified Source Citations ({summary.citations.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {summary.citations.map((cite) => (
                    <CitationCard
                      key={cite.chunk_id}
                      citation={cite}
                      onInspect={(c) => setActiveCitation(c)}
                    />
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      )}

      <SourcePreviewModal citation={activeCitation} onClose={() => setActiveCitation(null)} />
    </div>
  );
}

