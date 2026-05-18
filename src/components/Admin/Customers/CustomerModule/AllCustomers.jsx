import React, { useState, useEffect, useCallback } from "react";
import { ToastContainer, toast } from "react-toastify";
import { useSelector } from "react-redux";
import axios from "axios";
import {
  Plus,
  Search,
  Users,
  Briefcase,
  User,
  MapPin,
  CreditCard,
  Edit,
  Trash2,
  BarChart2,
  Eye,
  Mail,
  Percent,
  History,
  RotateCcw,
  XCircle,
  Clock,
  RefreshCw,
} from "lucide-react";
import { format } from "date-fns";

import Loader from "../../../loader/Loader";
import AddCustomer from "./AddCustomer";
import ViewCustomer from "./ViewCustomer";
import AuditInfoModal, { buildAuditRows } from "../../../shared/AuditInfoModal";
import Pagination from "../../Pagination";
import { domain, domainAccounting } from "../../../../security";
import { selectUserID } from "../../../../redux/IchthusSlice";

const formatDate = (dateString) => {
  if (!dateString) return "-";
  return format(new Date(dateString), "MMM dd, yyyy");
};

// ==========================================
// FORMATTER FOR BALANCE
// ==========================================
const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
};

// ==========================================
// SYNC CONFIRMATION MODAL
// ==========================================
const SyncConfirmModal = ({
  isOpen,
  onClose,
  onConfirm,
  customerCount,
  syncing,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col transform transition-all">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-white">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <div className="p-2 bg-emerald-50 rounded-full text-emerald-600">
              <RefreshCw size={18} className={syncing ? "animate-spin" : ""} />
            </div>
            Sync to Accounting
          </h2>
          <button
            onClick={onClose}
            disabled={syncing}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition disabled:opacity-50"
          >
            <XCircle size={22} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 bg-slate-50/50">
          <div className="bg-white p-4 rounded-xl border border-slate-200 mb-2">
            <p className="text-sm text-slate-600 leading-relaxed text-center">
              Are you sure you want to sync <br />
              <strong className="text-xl text-emerald-600">
                {customerCount}
              </strong>{" "}
              <br />
              customers to the Accounting system?
            </p>
            <p className="text-xs text-slate-400 text-center mt-3">
              This will securely push all current customer data to the
              centralized accounting database.
            </p>
          </div>

          {/* Footer Actions */}
          <div className="flex justify-end gap-3 pt-5">
            <button
              onClick={onClose}
              disabled={syncing}
              className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={syncing}
              className="px-4 py-2 flex items-center gap-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors shadow-sm disabled:opacity-70"
            >
              {syncing ? (
                <>
                  <RefreshCw size={16} className="animate-spin" /> Syncing...
                </>
              ) : (
                "Confirm Sync"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// HISTORY MODAL
// ==========================================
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
        `${domain}/api/Customers/history?search=${search}`,
      );
      setHistoryData(response.data);
    } catch {
      toast.error("Failed to load customer history.");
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-white">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <div className="p-2 bg-red-50 rounded-full text-red-500">
              <Trash2 size={18} />
            </div>
            Deleted Customer History
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-full transition"
          >
            <XCircle size={22} />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3 bg-slate-50/50">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search deleted customers..."
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-red-100 focus:border-red-400 text-sm outline-none transition-all"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 bg-slate-50/50">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader />
            </div>
          ) : historyData.length === 0 ? (
            <div className="text-center py-12">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-100 mb-3">
                <History size={20} className="text-slate-400" />
              </div>
              <p className="text-slate-500 text-sm">
                No deleted customers found.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {/* Desktop Table */}
              <div className="hidden sm:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm text-left text-slate-600">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50">
                    <tr>
                      <th className="px-4 py-3">Customer Name</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Deleted By</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-800 flex items-center gap-1">
                          {item.customerName}
                          <button
                            onClick={() => setAuditItem(item)}
                            className="text-amber-500 hover:text-amber-700 ml-1"
                            title="View Audit Info"
                          >
                            <Clock size={14} />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                            {item.customerType}
                          </span>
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
                            className="text-green-600 hover:text-green-700 font-semibold text-xs flex items-center justify-end gap-1 ml-auto"
                          >
                            <RotateCcw size={14} /> Restore
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stack */}
              <div className="sm:hidden flex flex-col gap-3">
                {currentItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h4 className="font-semibold text-slate-800">
                          {item.customerName}
                        </h4>
                        <span className="text-xs text-slate-400">
                          {item.customerType}
                        </span>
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
                    <div className="flex flex-col gap-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Trash2 size={10} className="text-red-400" />
                        Deleted by:{" "}
                        <span className="font-medium text-red-500">
                          {item.deletedByFullName || "Unknown"}
                        </span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock size={10} className="text-slate-400" />
                        {formatDate(item.deletedDate)}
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
                  paginate={(p) => setCurrentPage(p)}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <AuditInfoModal
        isOpen={!!auditItem}
        onClose={() => setAuditItem(null)}
        title={auditItem?.customerName}
        rows={buildAuditRows(auditItem)}
      />
    </div>
  );
};

// ==========================================
// MOBILE CARD (IMPROVED BALANCE BLOCK)
// ==========================================
const CustomerCard = ({ customer, onView, onEdit, onDelete, onAudit }) => (
  <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
    <div className="flex justify-between items-start mb-3">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
          <User size={18} />
        </div>
        <div>
          <span className="font-bold text-slate-800 text-lg block">
            {customer.customerName}
          </span>
          <span className="text-[10px] font-mono text-slate-400 block">
            {customer.customerCode}
          </span>
          <div className="flex gap-1 flex-wrap mt-0.5">
            <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full inline-block">
              {customer.customerType}
            </span>
            {customer.priceType && (
              <span className="text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full inline-block">
                {customer.priceType}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>

    {/* IMPROVED BALANCE BLOCK */}
    <div className="mb-4 bg-slate-50 rounded-xl border border-slate-100 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CreditCard size={16} className="text-slate-400" />
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Available Credit
          </span>
        </div>
        <span
          className={`text-base font-bold ${
            customer.availableBalance < 0 ? "text-red-600" : "text-emerald-600"
          }`}
        >
          {formatCurrency(customer.availableBalance)}
        </span>
      </div>
    </div>

    <div className="space-y-2 text-sm text-slate-600 mb-3 border-t border-slate-100 pt-3">
      <div className="flex items-center gap-2">
        <Mail size={14} className="text-slate-400" />
        <span className="truncate">{customer.email || "N/A"}</span>
      </div>
      <div className="flex items-center gap-2">
        <MapPin size={14} className="text-slate-400" />
        <span className="truncate">{customer.address || "No Address"}</span>
      </div>
      <div className="flex items-center gap-2">
        <CreditCard size={14} className="text-slate-400" />
        <span className="font-mono text-xs">
          {customer.tinNumber || "No TIN"}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Percent size={14} className="text-slate-400" />
        <span>EWT: </span>
        <span
          className={`px-2 py-0.5 rounded text-xs font-semibold ${
            customer.ewt === true
              ? "bg-orange-100 text-orange-700"
              : "bg-gray-100 text-gray-600"
          }`}
        >
          {customer.ewt ? "Yes" : "No"}
        </span>
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <User size={10} />
        {customer.createdByFullName || "System"} ·{" "}
        {formatDate(customer.createdDate)}
      </div>
    </div>

    {/* Actions */}
    <div className="flex gap-2 pt-3 border-t border-slate-100 flex-wrap">
      <button
        onClick={() => onAudit(customer)}
        className="flex-1 py-2 border border-amber-100 text-amber-600 rounded hover:bg-amber-50 text-xs font-medium flex justify-center items-center gap-1"
      >
        <Clock size={14} /> Audit
      </button>

      <button
        onClick={() => onView(customer.id)}
        className="flex-1 py-2 border border-blue-100 text-blue-600 rounded hover:bg-blue-50 text-xs font-medium flex justify-center items-center gap-1"
      >
        <Eye size={14} /> View
      </button>
      <button
        onClick={() => onEdit(customer)}
        className="flex-1 py-2 border border-indigo-100 text-indigo-600 rounded hover:bg-indigo-50 text-xs font-medium flex justify-center items-center gap-1"
      >
        <Edit size={14} /> Edit
      </button>
      <button
        onClick={() => onDelete(customer.id)}
        className="flex-1 py-2 border border-red-100 text-red-600 rounded hover:bg-red-50 text-xs font-medium flex justify-center items-center gap-1"
      >
        <Trash2 size={14} /> Delete
      </button>
    </div>
  </div>
);

// ==========================================
// MAIN COMPONENT
// ==========================================
const AllCustomers = () => {
  const currentUserID = useSelector(selectUserID);

  const [customerData, setCustomerData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [customerToEdit, setCustomerToEdit] = useState(null);
  const [isViewModalVisible, setIsViewModalVisible] = useState(false);
  const [customerToViewId, setCustomerToViewId] = useState(null);
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false);
  const [auditItem, setAuditItem] = useState(null);

  // Sync state
  const [isSyncModalVisible, setIsSyncModalVisible] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [viewMode, setViewMode] = useState("Walk-In");
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // --- Fetch ---
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${domain}/api/Customers`);
      setCustomerData(response.data);
    } catch {
      toast.error("Failed to fetch customers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- Filter ---
  useEffect(() => {
    const results = customerData.filter((item) => {
      const matchesType = (item.customerType || "Walk-In") === viewMode;
      const lower = searchQuery.toLowerCase();
      const matchesSearch =
        (item.customerName || "").toLowerCase().includes(lower) ||
        (item.email || "").toLowerCase().includes(lower) ||
        (item.tinNumber || "").toLowerCase().includes(lower);
      return matchesType && matchesSearch;
    });
    setFilteredCustomers(results);
    setCurrentPage(1);
  }, [viewMode, searchQuery, customerData]);

  // --- Soft Delete ---
  const handleSoftDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this customer?"))
      return;
    try {
      await axios.put(
        `${domain}/api/Customers/soft-delete/${id}`,
        { userID: currentUserID },
        { headers: { "Content-Type": "application/json" } },
      );
      toast.success("Customer moved to history!");
      fetchData();
    } catch {
      toast.error("Failed to delete customer.");
    }
  };

  // --- Restore ---
  const handleRestore = async (id) => {
    try {
      await axios.put(
        `${domain}/api/Customers/restore/${id}`,
        { userID: currentUserID },
        { headers: { "Content-Type": "application/json" } },
      );
      toast.success("Customer restored successfully!");
      fetchData();
    } catch {
      toast.error("Failed to restore customer.");
    }
  };

  // ==========================================
  // SYNC ACTION LOGIC
  // ==========================================
  const handleSyncToAccounting = async () => {
    if (!customerData || customerData.length === 0) {
      toast.error("No customers available to sync.");
      return;
    }

    try {
      setIsSyncing(true);

      const payload = customerData.map((c) => {
        const numericUserId = currentUserID ? parseInt(currentUserID, 10) : 0;

        return {
          customerId: c.customerCode || c.id?.toString() || "",
          name1: c.customerName || "",
          name2: c.businessStyle || "",
          street: c.address || "",
          cityId: c.cityId || "",
          districtId: c.districtId || "",
          countryId: c.countryId || "",
          regionId: c.regionId || "",
          zip: c.zipCode || c.zip || "",
          mobile: c.contactNumber || c.mobile || "",
          telephone: c.telephone || "",
          tin: c.tinNumber || c.tin || "",
          fax: c.fax || "",
          email: c.email || "",
          searchTerm: c.customerType || c.contactPerson || "",
          isEWT: !!c.ewt,
          certificateOfRegistration: c.certificateOfRegistration || "",
          createdDate: c.createdDate || new Date().toISOString(),
          createdBy: isNaN(numericUserId) ? 0 : numericUserId,
        };
      });

      const endpoint = `${domainAccounting}/api/Customer/bulk`;

      await axios.post(endpoint, payload, {
        headers: { "Content-Type": "application/json" },
      });

      toast.success(
        `Successfully synced ${payload.length} customers to Accounting!`,
      );
      setIsSyncModalVisible(false);
    } catch (error) {
      console.error("Accounting Sync Error:", error);
      toast.error("Failed to sync customers to Accounting.");
    } finally {
      setIsSyncing(false);
    }
  };

  // --- Modal Handlers ---
  const openModal = (customer = null) => {
    setCustomerToEdit(customer);
    setIsModalVisible(true);
  };

  const closeModal = () => {
    setIsModalVisible(false);
    setCustomerToEdit(null);
    fetchData();
  };

  const openViewModal = (id) => {
    setCustomerToViewId(id);
    setIsViewModalVisible(true);
  };

  const closeViewModal = () => {
    setIsViewModalVisible(false);
    setCustomerToViewId(null);
  };

  // --- Pagination ---
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentCustomers = filteredCustomers.slice(
    indexOfFirstItem,
    indexOfLastItem,
  );

  return (
    <div className="min-h-screen pb-12">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Header */}
      <div className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-20">
        <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <Users className="text-indigo-600" /> Customer Management
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Manage walk-in customers and corporate clients.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 w-full md:w-auto">
              <button
                onClick={() => setIsSyncModalVisible(true)}
                className="flex-1 md:flex-none flex justify-center items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 text-sm font-medium px-4 py-2.5 rounded-xl transition-all"
              >
                <RefreshCw size={18} />
                <span>Sync to Accounting</span>
              </button>

              <button
                onClick={() => setIsHistoryModalVisible(true)}
                className="flex-1 md:flex-none flex justify-center items-center gap-2 bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-medium px-4 py-2.5 rounded-xl transition-all"
              >
                <History size={18} />
                <span>History</span>
              </button>
              <button
                onClick={() => openModal()}
                className="flex-1 md:flex-none flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-md shadow-indigo-200 transition-all"
              >
                <Plus size={18} />
                Add Customer
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {/* Stats & Type Toggle */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
              <BarChart2 size={24} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Total {viewMode}s
              </p>
              <p className="text-2xl font-bold text-slate-800">
                {filteredCustomers.length}
              </p>
            </div>
          </div>

          <div className="md:col-span-2 bg-white p-2 rounded-2xl shadow-sm border border-slate-100 flex items-center">
            <div className="flex w-full p-1 bg-slate-100 rounded-xl">
              <button
                onClick={() => setViewMode("Walk-In")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                  viewMode === "Walk-In"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <User size={16} /> Walk-In
              </button>
              <button
                onClick={() => setViewMode("Client")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                  viewMode === "Client"
                    ? "bg-indigo-600 text-white shadow"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Briefcase size={16} /> Client
              </button>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder={`Search ${viewMode} by Name, Email, or TIN...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border-none ring-1 ring-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-400"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <Loader />
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <table className="w-full text-sm text-left text-slate-600">
                <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4 font-semibold">Customer Name</th>
                    <th className="px-6 py-4 font-semibold">Email</th>
                    <th className="px-6 py-4 font-semibold">TIN</th>
                    <th className="px-6 py-4 font-semibold text-center">EWT</th>
                    <th className="px-6 py-4 font-semibold">Credit Balance</th>
                    <th className="px-6 py-4 font-semibold">Created Info</th>
                    <th className="px-6 py-4 font-semibold text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentCustomers.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition">
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-800">
                          {item.customerName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {item.customerCode}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 mb-1 flex items-center gap-1">
                          <span>{item.businessStyle || item.customerType}</span>
                          {item.priceType && (
                            <>
                              <span>•</span>
                              <span className="text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                                {item.priceType}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <Mail size={14} className="text-slate-400" />
                          {item.email || "-"}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs">
                        {item.tinNumber || "-"}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded text-xs font-semibold ${
                            item.ewt === true
                              ? "bg-orange-100 text-orange-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {item.ewt ? "Yes" : "No"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <CreditCard size={14} className="text-slate-400" />
                          <span
                            className={`font-semibold ${
                              item.availableBalance < 0
                                ? "text-red-600"
                                : "text-emerald-600"
                            }`}
                          >
                            {formatCurrency(item.availableBalance)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-700">
                            {item.createdByFullName || "System"}
                          </span>
                          <span className="text-slate-400">
                            {formatDate(item.createdDate)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setAuditItem(item)}
                            className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="View Audit Info"
                          >
                            <Clock size={18} />
                          </button>

                          <button
                            onClick={() => openViewModal(item.id)}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="View Details"
                          >
                            <Eye size={18} />
                          </button>
                          <button
                            onClick={() => openModal(item)}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Edit"
                          >
                            <Edit size={18} />
                          </button>
                          <button
                            onClick={() => handleSoftDelete(item.id)}
                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {currentCustomers.length === 0 && (
                    <tr>
                      <td
                        colSpan="7"
                        className="px-6 py-10 text-center text-slate-400"
                      >
                        No customers found matching your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-slate-100 hidden md:block">
              <Pagination
                itemsPerPage={itemsPerPage}
                totalItems={filteredCustomers.length}
                currentPage={currentPage}
                paginate={(p) => setCurrentPage(p)}
              />
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden flex flex-col gap-3">
              {currentCustomers.map((item) => (
                <CustomerCard
                  key={item.id}
                  customer={item}
                  onView={openViewModal}
                  onEdit={openModal}
                  onDelete={handleSoftDelete}
                  onAudit={setAuditItem}
                />
              ))}
              {currentCustomers.length === 0 && (
                <div className="text-center py-10 text-slate-400 bg-white rounded-2xl border border-slate-100">
                  No customers found.
                </div>
              )}
              <div className="mt-2 pb-6">
                <Pagination
                  itemsPerPage={itemsPerPage}
                  totalItems={filteredCustomers.length}
                  currentPage={currentPage}
                  paginate={(p) => setCurrentPage(p)}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Sync Confirm Modal */}
      <SyncConfirmModal
        isOpen={isSyncModalVisible}
        onClose={() => setIsSyncModalVisible(false)}
        onConfirm={handleSyncToAccounting}
        customerCount={customerData.length}
        syncing={isSyncing}
      />

      {/* Add/Edit Modal */}
      {isModalVisible && (
        <AddCustomer
          onClose={closeModal}
          refreshData={fetchData}
          customerToEdit={customerToEdit}
        />
      )}

      {/* View Modal */}
      {isViewModalVisible && (
        <ViewCustomer customerId={customerToViewId} onClose={closeViewModal} />
      )}

      {/* History Modal */}
      <DeletedHistoryModal
        isOpen={isHistoryModalVisible}
        onClose={() => {
          setIsHistoryModalVisible(false);
          fetchData();
        }}
        onRestore={handleRestore}
      />

      {/* Audit Modal */}
      <AuditInfoModal
        isOpen={!!auditItem}
        onClose={() => setAuditItem(null)}
        title={auditItem?.customerName}
        rows={buildAuditRows(auditItem)}
      />
    </div>
  );
};

export default AllCustomers;
