import React, { useCallback, useEffect, useRef, useState } from "react";
import { ToastContainer, toast } from "react-toastify";
import axios from "axios";
import { useReactToPrint } from "react-to-print";
import {
  Loader,
  Printer,
  Plus,
  Edit,
  Trash2,
  Search,
  X,
  Package,
  Barcode,
  Tags,
  Filter,
  FileText,
  History,
  RotateCcw,
  Clock,
  User,
  XCircle,
  FileSpreadsheet,
  Upload,
  AlertTriangle,
  RefreshCw,
  Play,
  AlertOctagon,
} from "lucide-react";
import { format } from "date-fns";
import { useSelector } from "react-redux";

// Internal Imports
import AddProducts from "./AddProducts";
import Pagination from "../../Pagination";
import PrintBarcodeComponent from "./PrintBarcodeComponent";
import PrintSelectionModal from "./PrintSelectionModal";
import AuditInfoModal, { buildAuditRows } from "../../../shared/AuditInfoModal";
import Bulkproductpage from "../../ProductBulkUpload/Bulkproductpage";
import { domain } from "../../../../security";
import noImage from "../../../../Images/noImage.jpg";
import { selectUserID } from "../../../../redux/IchthusSlice";

const STORAGE_KEY = "bulk_product_session_group";

const formatDate = (dateString) => {
  if (!dateString) return "-";
  return format(new Date(dateString), "MMM dd, yyyy hh:mm a");
};

// ─────────────────────────────────────────────────────────────
// INLINE CONFIRM — for revert destructive action
// ─────────────────────────────────────────────────────────────
const InlineConfirm = ({ sessionLabel, onConfirm, onCancel, isLoading }) => (
  <div className="flex flex-col gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
    <div className="flex items-start gap-2">
      <AlertTriangle size={15} className="text-red-500 mt-0.5 shrink-0" />
      <div>
        <p className="text-sm font-bold text-red-800">
          Revert "{sessionLabel}"?
        </p>
        <p className="text-xs text-red-600 mt-0.5">
          This will soft-delete all products added in this session. This can be
          undone by re-evaluating and re-promoting.
        </p>
      </div>
    </div>
    <div className="flex gap-2 justify-end">
      <button
        onClick={onCancel}
        disabled={isLoading}
        className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition"
      >
        Cancel
      </button>
      <button
        onClick={onConfirm}
        disabled={isLoading}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg transition disabled:opacity-50"
      >
        {isLoading ? (
          <RefreshCw size={11} className="animate-spin" />
        ) : (
          <RotateCcw size={11} />
        )}
        {isLoading ? "Reverting…" : "Yes, Revert"}
      </button>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// UPLOAD HISTORY STATUS BADGE
// ─────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const map = {
    Promoted: "text-emerald-700 bg-emerald-50 border-emerald-200",
    PromotedWithConflicts: "text-amber-700 bg-amber-50 border-amber-200",
    Reverted: "text-red-700 bg-red-50 border-red-200",
    Draft: "text-slate-600 bg-slate-100 border-slate-200",
  };
  const label = {
    Promoted: "Merged",
    PromotedWithConflicts: "Merged w/ Conflicts",
    Reverted: "Reverted",
    Draft: "Draft (Staged)",
  };
  return (
    <span
      className={`px-2.5 py-1 rounded-md font-bold text-xs border ${
        map[status] ?? map.Draft
      }`}
    >
      {label[status] ?? status}
    </span>
  );
};

// ─────────────────────────────────────────────────────────────
// DELETED HISTORY MODAL
// ─────────────────────────────────────────────────────────────
const DeletedHistoryModal = ({ isOpen, onClose, onRestore }) => {
  const [historyData, setHistoryData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [auditItem, setAuditItem] = useState(null);

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(
        `${domain}/api/Products/history?search=${search}`,
      );
      setHistoryData(response.data);
    } catch {
      toast.error("Failed to load history");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (isOpen) {
      fetchHistory();
      setCurrentPage(1);
    }
  }, [isOpen, fetchHistory]);

  if (!isOpen) return null;

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = historyData.slice(indexOfFirstItem, indexOfLastItem);
  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in zoom-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-white">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <div className="p-2 bg-red-50 rounded-full text-red-500">
              <Trash2 size={18} />
            </div>
            Deleted Product History
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition"
          >
            <XCircle size={22} />
          </button>
        </div>

        <div className="px-4 py-3 bg-slate-50/50">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search deleted products..."
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-red-100 focus:border-red-400 text-sm outline-none transition-all"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader className="animate-spin text-indigo-500" />
            </div>
          ) : historyData.length === 0 ? (
            <div className="text-center py-12">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-100 mb-3">
                <History size={20} className="text-slate-400" />
              </div>
              <p className="text-slate-500 text-sm">
                No deleted records found.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="hidden sm:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm text-left text-slate-600">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50">
                    <tr>
                      <th className="px-4 py-3">Product Name</th>
                      <th className="px-4 py-3">Item Code</th>
                      <th className="px-4 py-3">Deleted By</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-800 flex items-center gap-1">
                          {item.productName}
                          <button
                            onClick={() => setAuditItem(item)}
                            className="text-amber-500 hover:text-amber-700 ml-2 p-1 hover:bg-amber-50 rounded"
                            title="View Audit Info"
                          >
                            <Clock size={14} />
                          </button>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                          {item.itemCode}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className="font-medium text-red-500">
                            {item.deletedByFullName || "Unknown"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-red-500 text-xs">
                          {formatDate(item.deletedDate)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={async () => {
                              await onRestore(item.id);
                              fetchHistory();
                            }}
                            className="text-green-600 hover:text-green-700 font-semibold text-xs flex items-center justify-end gap-1 ml-auto bg-green-50 px-2 py-1 rounded hover:bg-green-100 transition"
                          >
                            <RotateCcw size={14} /> Restore
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="sm:hidden flex flex-col gap-3">
                {currentItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h4 className="font-semibold text-slate-800">
                          {item.productName}
                        </h4>
                        <p className="text-xs text-slate-400 font-mono">
                          {item.itemCode}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setAuditItem(item)}
                          className="p-2 bg-amber-50 text-amber-500 rounded-lg hover:bg-amber-100 transition"
                        >
                          <Clock size={16} />
                        </button>
                        <button
                          onClick={async () => {
                            await onRestore(item.id);
                            fetchHistory();
                          }}
                          className="p-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition"
                        >
                          <RotateCcw size={18} />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-slate-500 border-t border-slate-50 pt-2 mt-2">
                      <span className="flex items-center gap-1">
                        <Trash2 size={10} className="text-red-400" />
                        Deleted by{" "}
                        <span className="font-medium text-red-500">
                          {item.deletedByFullName || "Unknown"}
                        </span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-2">
                <Pagination
                  itemsPerPage={itemsPerPage}
                  totalItems={historyData.length}
                  currentPage={currentPage}
                  paginate={paginate}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <AuditInfoModal
        isOpen={!!auditItem}
        onClose={() => setAuditItem(null)}
        title={auditItem?.productName}
        rows={buildAuditRows(auditItem)}
      />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// MOBILE PRODUCT CARD
// ─────────────────────────────────────────────────────────────
const ProductCard = ({ product, onEdit, onDelete, onPrint, onAudit }) => (
  <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
    <div className="flex justify-between items-start mb-2">
      <div className="flex items-center gap-2">
        <Package className="w-4 h-4 text-indigo-500" />
        <span className="font-bold text-slate-800">{product.productName}</span>
      </div>
      <span
        className={`px-2 py-1 rounded text-xs font-semibold ${
          product.hasSerial
            ? "bg-green-100 text-green-700"
            : "bg-slate-100 text-slate-600"
        }`}
      >
        {product.hasSerial ? "Has Serial" : "No Serial"}
      </span>
    </div>
    <div className="text-sm text-slate-600 space-y-2 my-3">
      <div className="grid grid-cols-2 gap-2">
        <p className="flex items-center gap-2 text-xs font-mono bg-slate-50 p-1 rounded">
          <span className="text-slate-400">Code:</span> {product.itemCode}
        </p>
        <p className="flex items-center gap-2 text-xs font-mono bg-slate-50 p-1 rounded">
          <Barcode size={12} /> {product.barCode || "N/A"}
        </p>
      </div>
      <p className="flex items-center gap-2 text-xs text-slate-500">
        <Tags size={12} /> {product.brandName || "-"} /{" "}
        {product.categoryName || "Uncategorized"}
      </p>
    </div>
    <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100">
      <button
        onClick={() => onAudit(product)}
        className="flex-1 py-2 border border-amber-100 text-amber-600 rounded hover:bg-amber-50 text-xs font-medium flex justify-center items-center gap-1"
      >
        <Clock size={14} /> Audit
      </button>
      <button
        onClick={() => onEdit(product)}
        className="flex-1 py-2 border border-indigo-100 text-indigo-600 rounded hover:bg-indigo-50 text-xs font-medium flex justify-center items-center gap-1"
      >
        <Edit size={14} /> Edit
      </button>
      <button
        onClick={() => onPrint(product)}
        className="flex-1 py-2 border border-slate-200 text-slate-600 rounded hover:bg-slate-50 text-xs font-medium flex justify-center items-center gap-1"
      >
        <Printer size={14} /> Print
      </button>
      <button
        onClick={() => onDelete(product.id)}
        className="flex-1 py-2 border border-red-100 text-red-600 rounded hover:bg-red-50 text-xs font-medium flex justify-center items-center gap-1"
      >
        <Trash2 size={14} /> Del
      </button>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// UPLOAD HISTORY PANEL (lives inside Bulk Upload tab)
// ─────────────────────────────────────────────────────────────
const UploadHistoryPanel = ({
  onRestoreSession,
  onRefreshProducts,
  currentUserID,
}) => {
  const [historySessions, setHistorySessions] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [confirmRevertId, setConfirmRevertId] = useState(null);
  const [revertingId, setRevertingId] = useState(null);
  const [restoreSessionId, setRestoreSessionId] = useState(null);
  const [isStagingOpen, setIsStagingOpen] = useState(false);

  const getSessionGroupId = useCallback(() => {
    let id = localStorage.getItem(STORAGE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  }, []);

  const fetchHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const res = await axios.get(
        `${domain}/api/BulkProductUpload/sessions/${getSessionGroupId()}`,
      );
      setHistorySessions(res.data);
    } catch {
      toast.error("Failed to load upload history.");
    } finally {
      setIsLoadingHistory(false);
    }
  }, [getSessionGroupId]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleRevertConfirm = async (sessionId) => {
    setRevertingId(sessionId);
    try {
      const res = await axios.post(
        `${domain}/api/BulkProductUpload/session/${sessionId}/revert`,
        {
          revertedByUserId: currentUserID,
          reason: "User requested revert from UI",
        },
      );
      const { revertedCount, warning } = res.data;
      if (warning) {
        toast.warning(`Reverted ${revertedCount} product(s). ${warning}`);
      } else {
        toast.success(`Successfully reverted ${revertedCount} product(s).`);
      }
      setConfirmRevertId(null);
      fetchHistory();
      if (onRefreshProducts) onRefreshProducts();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to revert session.");
    } finally {
      setRevertingId(null);
    }
  };

  const handleRestore = (sessionId) => {
    setRestoreSessionId(sessionId);
    setIsStagingOpen(true);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Panel header */}
      <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <div>
          <h3 className="text-base font-bold text-slate-800">Past Uploads</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            View summaries, revert mistakes, or re-evaluate old uploads.
          </p>
        </div>
        <button
          onClick={fetchHistory}
          className="p-2 text-slate-400 hover:text-indigo-600 bg-white rounded-lg border border-slate-200 transition"
          title="Refresh"
        >
          <RefreshCw
            size={16}
            className={isLoadingHistory ? "animate-spin" : ""}
          />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50/50 border-b border-slate-100 text-slate-500">
            <tr>
              <th className="px-5 py-3.5 font-semibold text-xs uppercase tracking-wide">
                Date & Label
              </th>
              <th className="px-5 py-3.5 font-semibold text-xs uppercase tracking-wide">
                Status
              </th>
              <th className="px-5 py-3.5 font-semibold text-xs uppercase tracking-wide text-center">
                Added
              </th>
              <th className="px-5 py-3.5 font-semibold text-xs uppercase tracking-wide text-center">
                Skipped
              </th>
              <th className="px-5 py-3.5 font-semibold text-xs uppercase tracking-wide text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {historySessions.length === 0 && (
              <tr>
                <td colSpan="5" className="text-center py-14 text-slate-400">
                  {isLoadingHistory ? (
                    <div className="flex items-center justify-center gap-2">
                      <Loader size={16} className="animate-spin" /> Loading…
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <FileSpreadsheet
                        size={28}
                        className="text-slate-300 mb-1"
                      />
                      No upload history found for this browser.
                    </div>
                  )}
                </td>
              </tr>
            )}

            {historySessions.map((s) => (
              <React.Fragment key={s.id}>
                <tr className="hover:bg-slate-50/50 transition align-top">
                  <td className="px-5 py-4">
                    <div className="font-bold text-slate-800 text-sm">
                      {s.sessionLabel}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {new Date(s.uploadedAt).toLocaleString()}
                    </div>
                  </td>
                  <td className="px-5 py-4 align-middle">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="px-5 py-4 text-center font-mono align-middle">
                    <span className="text-emerald-600 font-bold">
                      {s.okCount + s.warningCount}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center font-mono align-middle">
                    <span className="text-red-500 font-bold">
                      {s.errorCount}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right align-middle">
                    <div className="flex justify-end gap-2">
                      {(s.status === "Promoted" ||
                        s.status === "PromotedWithConflicts") && (
                        <button
                          onClick={() =>
                            setConfirmRevertId(
                              confirmRevertId === s.id ? null : s.id,
                            )
                          }
                          disabled={revertingId === s.id}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-red-600 bg-white hover:bg-red-50 border border-red-200 rounded-lg transition disabled:opacity-50"
                        >
                          <RotateCcw size={12} /> Revert
                        </button>
                      )}
                      {(s.status === "Reverted" || s.status === "Draft") && (
                        <button
                          onClick={() => handleRestore(s.id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-600 bg-white hover:bg-indigo-50 border border-indigo-200 rounded-lg transition"
                        >
                          <Play size={12} />
                          {s.status === "Draft" ? "Resume" : "Re-evaluate"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>

                {confirmRevertId === s.id && (
                  <tr>
                    <td colSpan="5" className="px-5 pb-4">
                      <InlineConfirm
                        sessionLabel={s.sessionLabel}
                        onConfirm={() => handleRevertConfirm(s.id)}
                        onCancel={() => setConfirmRevertId(null)}
                        isLoading={revertingId === s.id}
                      />
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Restore/Re-evaluate modal */}
      {isStagingOpen && (
        <Bulkproductpage
          isOpen={isStagingOpen}
          initialRestoreId={restoreSessionId}
          onClose={() => {
            setIsStagingOpen(false);
            setRestoreSessionId(null);
            fetchHistory();
          }}
          onSuccess={() => {
            setIsStagingOpen(false);
            setRestoreSessionId(null);
            fetchHistory();
            if (onRefreshProducts) onRefreshProducts();
          }}
        />
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// BULK UPLOAD TAB CONTENT
// ─────────────────────────────────────────────────────────────
const BulkUploadTab = ({
  onOpenUploadModal,
  onRefreshProducts,
  currentUserID,
}) => (
  <div className="flex flex-col gap-8">
    {/* Quick action cards */}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {/* Download template card */}
      <div className="bg-white rounded-2xl p-7 border border-slate-200 shadow-sm flex flex-col items-start gap-4">
        <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center">
          <FileSpreadsheet size={22} className="text-indigo-600" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-800 mb-1">
            How it works
          </h3>
          <p className="text-sm text-slate-500 leading-relaxed">
            Download the Excel template, fill in your products using the
            dropdowns for categories, brands and UOMs, then upload it back here
            for validation before anything is saved.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 w-full">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          Template includes dropdown validation · Max 5,000 rows
        </div>
      </div>

      {/* Upload CTA card */}
      <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-2xl p-7 flex flex-col items-start gap-4 shadow-sm">
        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center">
          <Upload size={22} className="text-white" />
        </div>
        <div>
          <h3 className="text-base font-bold text-white mb-1">
            Start a New Upload
          </h3>
          <p className="text-sm text-indigo-200 leading-relaxed">
            Ready to go? Click below to open the uploader. All rows are
            validated before anything is written to the database.
          </p>
        </div>
        <button
          onClick={onOpenUploadModal}
          className="mt-auto flex items-center gap-2 bg-white text-indigo-700 font-bold text-sm px-5 py-2.5 rounded-xl hover:bg-indigo-50 transition shadow-sm"
        >
          <Upload size={16} /> Upload Excel File
        </button>
      </div>
    </div>

    {/* Upload History table */}
    <div>
      <div className="flex items-center gap-2 mb-4">
        <History size={16} className="text-slate-500" />
        <h3 className="text-base font-bold text-slate-800">
          Upload History & Reverts
        </h3>
      </div>
      <UploadHistoryPanel
        onRefreshProducts={onRefreshProducts}
        currentUserID={currentUserID}
      />
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// MAIN PARENT: AllProducts
// ─────────────────────────────────────────────────────────────
const AllProducts = () => {
  const currentUserID = useSelector(selectUserID);

  // ── Tab state ──────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState("products");

  // ── Product list state ────────────────────────────────────
  const [productData, setProductData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [productToEdit, setProductToEdit] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false);
  const [auditItem, setAuditItem] = useState(null);

  const [selectedDescription, setSelectedDescription] = useState("");
  const [selectedImage, setSelectedImage] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filteredProducts, setFilteredProducts] = useState([]);

  // ── Print state ───────────────────────────────────────────
  const [printModalVisible, setPrintModalVisible] = useState(false);
  const [selectedProductsForPrint, setSelectedProductsForPrint] = useState([]);
  const [barcodeToPrint, setBarcodeToPrint] = useState(null);
  const printBarcodeRef = useRef();

  // ── Bulk upload modal state ───────────────────────────────
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);

  // ─────────────────────────────────────────────────────────
  // DATA FETCHING
  // ─────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${domain}/api/Products`);
      const formattedData = response.data.map((item) => ({
        ...item,
        productImage: noImage,
      }));
      setProductData(formattedData);
    } catch (error) {
      toast.error("Failed to fetch products.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ─────────────────────────────────────────────────────────
  // FILTERING
  // ─────────────────────────────────────────────────────────
  useEffect(() => {
    let results = productData.filter((product) => {
      const searchLower = searchTerm.toLowerCase();
      return (
        (product.productName?.toLowerCase() || "").includes(searchLower) ||
        (product.itemCode?.toLowerCase() || "").includes(searchLower) ||
        (product.barCode?.toLowerCase() || "").includes(searchLower)
      );
    });
    if (filterCategory) {
      results = results.filter(
        (item) =>
          (item.categoryName?.toLowerCase() || "").includes(
            filterCategory.toLowerCase(),
          ) ||
          (item.brandName?.toLowerCase() || "").includes(
            filterCategory.toLowerCase(),
          ),
      );
    }
    setFilteredProducts(results);
    setCurrentPage(1);
  }, [searchTerm, filterCategory, productData]);

  // ─────────────────────────────────────────────────────────
  // ACTIONS
  // ─────────────────────────────────────────────────────────
  const deleteProduct = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?"))
      return;
    try {
      await axios.put(
        `${domain}/api/Products/soft-delete/${id}`,
        { userID: currentUserID },
        { headers: { "Content-Type": "application/json" } },
      );
      toast.success("Product moved to history!");
      fetchData();
    } catch {
      toast.error("Failed to delete product.");
    }
  };

  const handleRestore = async (id) => {
    try {
      await axios.put(
        `${domain}/api/Products/restore/${id}`,
        { userID: currentUserID },
        { headers: { "Content-Type": "application/json" } },
      );
      toast.success("Product Restored Successfully!");
      fetchData();
    } catch {
      toast.error("Failed to restore Product.");
    }
  };

  const openModal = (product = null) => {
    setProductToEdit(product);
    setIsModalVisible(true);
  };
  const closeModal = () => {
    setProductToEdit(null);
    setIsModalVisible(false);
  };

  // ─────────────────────────────────────────────────────────
  // PRINT
  // ─────────────────────────────────────────────────────────
  const handlePrint = (product) => {
    if (product?.barCode?.length !== 13 || !/^\d{13}$/.test(product.barCode)) {
      toast.error("Barcode must be a 13-digit EAN-13 format to print.");
      return;
    }
    setBarcodeToPrint(product);
    setTimeout(handlePrintBarcode, 500);
  };

  const handlePrintBarcode = useReactToPrint({
    content: () => printBarcodeRef.current,
    documentTitle: "Product-Barcode",
  });

  const handlePrintAll = () => {
    const printableProducts = filteredProducts.filter(
      (p) => p.barCode && p.barCode.length === 13 && /^\d{13}$/.test(p.barCode),
    );
    if (printableProducts.length === 0) {
      toast.info("No products with valid EAN-13 barcodes to print.");
      return;
    }
    setSelectedProductsForPrint(printableProducts);
    setPrintModalVisible(true);
  };

  const handlePrintSelected = () => {
    const printData = selectedProductsForPrint.map((p) => ({
      barCode: p.barCode,
      productName: p.productName,
    }));
    setBarcodeToPrint(printData);
    setTimeout(handlePrintBarcode, 500);
    setPrintModalVisible(false);
  };

  // ─────────────────────────────────────────────────────────
  // PAGINATION
  // ─────────────────────────────────────────────────────────
  const indexOfLastProduct = currentPage * itemsPerPage;
  const indexOfFirstProduct = indexOfLastProduct - itemsPerPage;
  const currentProducts = filteredProducts.slice(
    indexOfFirstProduct,
    indexOfLastProduct,
  );
  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  // Stats
  const totalProducts = productData.length;
  const totalSerialized = productData.filter((p) => p.hasSerial).length;
  const totalWithBarcode = productData.filter((p) => p.barCode).length;

  // ─────────────────────────────────────────────────────────
  // TAB CONFIG
  // ─────────────────────────────────────────────────────────
  const tabs = [
    { key: "products", label: "Products", icon: <Package size={15} /> },
    {
      key: "bulk",
      label: "Bulk Upload",
      icon: <FileSpreadsheet size={15} />,
    },
  ];

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen pb-16">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* ── STICKY HEADER ── */}
      <div className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-20">
        <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top row: title + actions */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pt-4 pb-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <Package className="text-indigo-600" /> Product Dashboard
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Manage inventory items, barcodes, and configurations.
              </p>
            </div>

            <div className="flex gap-2 flex-wrap">
              {/* Deleted history button — always visible */}
              <button
                onClick={() => setIsHistoryModalVisible(true)}
                className="flex items-center gap-2 bg-gray-600 hover:bg-gray-700 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm transition-all"
              >
                <History size={17} />
                <span className="hidden sm:inline">Deleted History</span>
              </button>

              {/* Context-aware right-side buttons */}
              {activeTab === "products" && (
                <>
                  {/* <button
                    onClick={handlePrintAll}
                    className="flex items-center gap-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold px-4 py-2.5 rounded-lg shadow-sm transition-all"
                  >
                    <Printer size={17} />
                    <span className="hidden sm:inline">Print All</span>
                  </button> */}
                  {/* ── BULK UPLOAD BUTTON ── */}
                  <button
                    onClick={() => setIsBulkUploadOpen(true)}
                    className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold px-4 py-2.5 rounded-lg shadow-sm transition-all"
                  >
                    <FileSpreadsheet size={17} />
                    <span className="hidden sm:inline">Bulk Upload</span>
                  </button>
                  <button
                    onClick={() => openModal()}
                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm transition-all"
                  >
                    <Plus size={17} /> Add Product
                  </button>
                </>
              )}

              {activeTab === "bulk" && (
                <button
                  onClick={() => setIsBulkUploadOpen(true)}
                  className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm transition-all"
                >
                  <Upload size={17} /> New Upload
                </button>
              )}
            </div>
          </div>

          {/* Tab row */}
          <div className="flex gap-1 -mb-px">
            {tabs.map(({ key, label, icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border-b-2 transition-all ${
                  activeTab === key
                    ? "border-indigo-600 text-indigo-600"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── PAGE BODY ── */}
      <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {/* ══════ PRODUCTS TAB ══════ */}
        {activeTab === "products" && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
                  <Package />
                </div>
                <div>
                  <p className="text-sm text-slate-500">Total Products</p>
                  <p className="text-2xl font-bold text-slate-800">
                    {totalProducts}
                  </p>
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4">
                <div className="p-3 bg-green-50 text-green-600 rounded-lg">
                  <Barcode />
                </div>
                <div>
                  <p className="text-sm text-slate-500">With Barcode</p>
                  <p className="text-2xl font-bold text-slate-800">
                    {totalWithBarcode}
                  </p>
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4">
                <div className="p-3 bg-slate-50 text-slate-500 rounded-lg">
                  <Tags />
                </div>
                <div>
                  <p className="text-sm text-slate-500">Serialized Items</p>
                  <p className="text-2xl font-bold text-slate-800">
                    {totalSerialized}
                  </p>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 grid md:grid-cols-3 gap-4 mb-6">
              <div className="relative md:col-span-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search Name, Item Code, or Barcode..."
                  className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="relative">
                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter Brand or Category..."
                  className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                />
              </div>
            </div>

            {/* Table / Cards */}
            {loading ? (
              <div className="flex justify-center py-20">
                <Loader className="animate-spin text-indigo-500" size={40} />
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                  <table className="w-full text-sm text-left text-slate-600">
                    <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-4">Product</th>
                        <th className="px-6 py-4">Codes</th>
                        <th className="px-6 py-4">Classification</th>
                        <th className="px-6 py-4 text-center">Details</th>
                        <th className="px-6 py-4 text-center">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {currentProducts.map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50 transition"
                        >
                          <td className="px-6 py-4">
                            <span className="font-bold text-slate-800">
                              {item.productName}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1">
                              <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded w-fit text-slate-700">
                                {item.itemCode}
                              </span>
                              <span className="text-xs text-slate-500 font-mono">
                                {item.barCode || "No Barcode"}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-xs text-slate-600">
                            <div className="text-slate-400">
                              {item.categoryName || "Uncategorized"}
                            </div>
                            <div className="font-medium">
                              {item.categoryTwoName || "-"}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            {item.description?.length > 0 ? (
                              <button
                                onClick={() =>
                                  setSelectedDescription(item.description)
                                }
                                className="text-slate-400 hover:text-indigo-600 transition"
                                title="View Description"
                              >
                                <FileText size={18} />
                              </button>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                item.hasSerial
                                  ? "bg-green-100 text-green-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {item.hasSerial ? "Serialized" : "Standard"}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setAuditItem(item)}
                                className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded transition"
                                title="Audit Trail"
                              >
                                <Clock size={16} />
                              </button>
                              <button
                                onClick={() => handlePrint(item)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition"
                                title="Print Barcode"
                              >
                                <Printer size={16} />
                              </button>
                              <button
                                onClick={() => openModal(item)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition"
                                title="Edit"
                              >
                                <Edit size={16} />
                              </button>
                              <button
                                onClick={() => deleteProduct(item.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition"
                                title="Delete"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {currentProducts.length === 0 && (
                        <tr>
                          <td
                            colSpan="6"
                            className="px-6 py-10 text-center text-slate-400"
                          >
                            No products found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="md:hidden grid grid-cols-1 gap-4">
                  {currentProducts.map((item) => (
                    <ProductCard
                      key={item.id}
                      product={item}
                      onEdit={openModal}
                      onDelete={deleteProduct}
                      onPrint={handlePrint}
                      onAudit={setAuditItem}
                    />
                  ))}
                  {currentProducts.length === 0 && (
                    <div className="text-center py-10 text-slate-400 bg-white rounded-lg border border-slate-200">
                      No products found.
                    </div>
                  )}
                </div>

                <div className="mt-6">
                  <Pagination
                    itemsPerPage={itemsPerPage}
                    totalItems={filteredProducts.length}
                    currentPage={currentPage}
                    paginate={paginate}
                  />
                </div>
              </>
            )}
          </>
        )}

        {/* ══════ BULK UPLOAD TAB ══════ */}
        {activeTab === "bulk" && (
          <BulkUploadTab
            onOpenUploadModal={() => setIsBulkUploadOpen(true)}
            onRefreshProducts={fetchData}
            currentUserID={currentUserID}
          />
        )}
      </div>

      {/* ── HIDDEN PRINT COMPONENT ── */}
      <div style={{ display: "none" }}>
        <PrintBarcodeComponent ref={printBarcodeRef} barcode={barcodeToPrint} />
      </div>

      {/* ── EDIT / ADD PRODUCT MODAL ── */}
      {isModalVisible && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm z-50 p-4 animate-in fade-in duration-200">
          <AddProducts
            onClose={closeModal}
            refreshData={fetchData}
            productToEdit={productToEdit}
          />
        </div>
      )}

      {/* ── IMAGE PREVIEW MODAL ── */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/90 backdrop-blur-sm p-4"
          onClick={() => setSelectedImage("")}
        >
          <button className="absolute top-4 right-4 text-white p-2 hover:bg-white/10 rounded-full transition">
            <X size={32} />
          </button>
          <img
            src={selectedImage}
            alt="Preview"
            className="max-w-full max-h-[85vh] rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* ── DESCRIPTION MODAL ── */}
      {selectedDescription && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-800">Product Description</h3>
              <button
                onClick={() => setSelectedDescription("")}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <p className="text-slate-600 whitespace-pre-wrap leading-relaxed">
                {selectedDescription}
              </p>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedDescription("")}
                className="px-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 font-medium text-sm shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── BATCH PRINT MODAL ── */}
      <PrintSelectionModal
        visible={printModalVisible}
        products={filteredProducts}
        selectedProducts={selectedProductsForPrint}
        onClose={() => setPrintModalVisible(false)}
        onPrint={handlePrintSelected}
        onCheckboxChange={(selection) => setSelectedProductsForPrint(selection)}
      />

      {/* ── DELETED HISTORY MODAL ── */}
      <DeletedHistoryModal
        isOpen={isHistoryModalVisible}
        onClose={() => {
          setIsHistoryModalVisible(false);
          fetchData();
        }}
        onRestore={handleRestore}
      />

      {/* ── AUDIT TRAIL MODAL ── */}
      <AuditInfoModal
        isOpen={!!auditItem}
        onClose={() => setAuditItem(null)}
        title={auditItem?.productName}
        rows={buildAuditRows(auditItem)}
      />

      {/* ── BULK PRODUCT UPLOAD MODAL (triggered from header button OR bulk tab) ── */}
      {isBulkUploadOpen && (
        <Bulkproductpage
          isOpen={isBulkUploadOpen}
          initialRestoreId={null}
          onClose={() => setIsBulkUploadOpen(false)}
          onSuccess={() => {
            setIsBulkUploadOpen(false);
            fetchData(); // refresh product list after a successful bulk upload
            toast.success("Bulk upload complete — product list refreshed.");
          }}
        />
      )}
    </div>
  );
};

export default AllProducts;
