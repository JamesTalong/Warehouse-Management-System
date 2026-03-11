import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { ToastContainer, toast } from "react-toastify";
import { useSelector } from "react-redux";
import axios from "axios";
import {
  Plus,
  Search,
  MapPin,
  Trash2,
  Zap,
  History,
  RotateCcw,
  XCircle,
  Clock,
} from "lucide-react";
import { format } from "date-fns";

import Loader from "../../../loader/Loader";
import AddSellingPrice from "./AddSellingPrice.jsx";
import AuditInfoModal, { buildAuditRows } from "../../../shared/AuditInfoModal";
import Pagination from "../../Pagination";
import { domain } from "../../../../security";
import { selectUserID } from "../../../../redux/IchthusSlice";

const formatDate = (d) => (d ? format(new Date(d), "MMM dd, yyyy") : "-");

// ==========================================
// DELETED HISTORY MODAL
// ==========================================
const DeletedHistoryModal = ({ isOpen, onClose, onRestore }) => {
  const [historyData, setHistoryData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState(""); // FIX #5: debounce search
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [auditItem, setAuditItem] = useState(null);

  // FIX #5: Debounce — only fire API call 400ms after user stops typing
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  // FIX #6: Reset page when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(
        `${domain}/api/SellingPriceHistories/history?search=${debouncedSearch}`,
      );
      setHistoryData(res.data);
    } catch {
      toast.error("Failed to load selling price history.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]); // FIX #5: depend on debounced value, not raw search

  useEffect(() => {
    if (isOpen) {
      fetchHistory();
      setCurrentPage(1);
    }
  }, [isOpen, fetchHistory]);

  // Reset search when modal closes so it's clean on next open
  useEffect(() => {
    if (!isOpen) {
      setSearch("");
      setDebouncedSearch("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const indexOfLast = currentPage * itemsPerPage;
  const currentItems = historyData.slice(
    indexOfLast - itemsPerPage,
    indexOfLast,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-white">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <div className="p-2 bg-red-50 rounded-full text-red-500">
              <Trash2 size={18} />
            </div>
            Deleted Selling Price History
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
              placeholder="Search by product or location..."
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
                No deleted selling prices found.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="hidden sm:block bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <table className="w-full text-sm text-left text-slate-600">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">UOM</th>
                      <th className="px-4 py-3">VAT Inc</th>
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
                          {item.productName}
                          <button
                            onClick={() => setAuditItem(item)}
                            className="text-amber-500 hover:text-amber-700 ml-1"
                            title="View Audit Info"
                          >
                            <Clock size={14} />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {item.locationName}
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-indigo-600">
                          {item.uom}
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-slate-800">
                          ₱{Number(item.vatInc).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {item.endDate ? (
                            <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full font-semibold">
                              Promo
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-semibold">
                              Standard
                            </span>
                          )}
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
                              fetchHistory(); // refresh list after restore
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

              {/* Mobile stack */}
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
                        <span className="text-xs text-slate-400">
                          {item.locationName} · {item.uom}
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
                      <span className="font-bold text-slate-800">
                        ₱{Number(item.vatInc).toLocaleString()} VAT Inc
                      </span>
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
        title={`${auditItem?.productName} — ${auditItem?.uom}`}
        rows={buildAuditRows(auditItem)}
      />
    </div>
  );
};

// ==========================================
// MAIN COMPONENT
// ==========================================
const AllSellingPriceHistories = () => {
  const currentUserID = useSelector(selectUserID);

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false);
  const [productUomsMap, setProductUomsMap] = useState({});
  const [modalConfig, setModalConfig] = useState({
    itemToEdit: null,
    prefillData: null,
  });
  const [auditItem, setAuditItem] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [locations, setLocations] = useState([]);

  // FIX #4: Use a ref to track which product IDs have already been fetched
  // so the UOM useEffect never causes an infinite re-render loop
  const fetchedUomIdsRef = useRef(new Set());

  // --- Fetch ---
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${domain}/api/SellingPriceHistories`);
      setData(response.data);

      const distinctLocations = [
        ...new Set(
          response.data.map((item) => item.locationName).filter(Boolean),
        ),
      ].sort();

      setLocations([...distinctLocations, "All"]);
      setSelectedLocation((prev) =>
        prev && prev !== "All" && distinctLocations.includes(prev)
          ? prev
          : distinctLocations.length > 0
            ? distinctLocations[0]
            : "All",
      );
    } catch {
      toast.error("Failed to fetch selling prices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- Group ---
  const groupedData = useMemo(() => {
    const groups = {};
    data.forEach((item) => {
      const key = `${item.productId}-${item.locationId}`;
      if (!groups[key]) {
        groups[key] = {
          uniqueKey: key,
          productId: item.productId,
          productName: item.productName,
          locationId: item.locationId,
          locationName: item.locationName,
          notes: item.notes,
          standardPrices: {},
          promos: [],
          _auditSample: item,
        };
      }
      if (item.endDate) groups[key].promos.push(item);
      else groups[key].standardPrices[item.uom] = item;
    });
    return Object.values(groups);
  }, [data]);

  // FIX #6: Reset page when search or location filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedLocation]);

  const filteredGroups = groupedData.filter((group) => {
    const matchesLocation =
      selectedLocation === "All" || group.locationName === selectedLocation;
    return (
      (group.productName || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) && matchesLocation
    );
  });

  const indexOfLastItem = currentPage * itemsPerPage;
  const currentItems = filteredGroups.slice(
    indexOfLastItem - itemsPerPage,
    indexOfLastItem,
  );

  // FIX #4: Lazy-load UOMs — use ref to track fetched IDs, not productUomsMap state
  // This prevents the effect from re-running every time productUomsMap is updated
  useEffect(() => {
    if (currentItems.length === 0) return;

    const visibleIds = [
      ...new Set(currentItems.map((item) => item.productId)),
    ].filter((id) => !fetchedUomIdsRef.current.has(id));

    if (visibleIds.length === 0) return;

    // Mark as fetched immediately to prevent duplicate requests
    visibleIds.forEach((id) => fetchedUomIdsRef.current.add(id));

    const fetchUoms = async () => {
      const results = await Promise.all(
        visibleIds.map(async (id) => {
          try {
            const res = await axios.get(
              `${domain}/api/Products/${id}/pricing-uoms`,
            );
            return { id, uoms: res.data };
          } catch {
            // On failure, remove from ref so it can be retried
            fetchedUomIdsRef.current.delete(id);
            return { id, uoms: [] };
          }
        }),
      );
      setProductUomsMap((prev) => ({
        ...prev,
        ...Object.fromEntries(results.map((r) => [r.id, r.uoms])),
      }));
    };

    fetchUoms();
  }, [currentItems]); // FIX #4: only currentItems as dependency — no productUomsMap

  // --- Soft Delete ---
  const handleSoftDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this selling price?"))
      return;
    try {
      await axios.put(
        `${domain}/api/SellingPriceHistories/soft-delete/${id}`,
        { userID: currentUserID },
        { headers: { "Content-Type": "application/json" } },
      );
      toast.success("Selling price moved to history!");
      fetchData();
    } catch {
      toast.error("Failed to delete selling price.");
    }
  };

  // --- Restore ---
  // FIX: surface the specific conflict error message from the API
  const handleRestore = async (id) => {
    try {
      await axios.put(
        `${domain}/api/SellingPriceHistories/restore/${id}`,
        { userID: currentUserID },
        { headers: { "Content-Type": "application/json" } },
      );
      toast.success("Selling price restored successfully!");
      fetchData();
    } catch (error) {
      const message =
        error.response?.data?.message || "Failed to restore selling price.";
      toast.error(message);
    }
  };

  // --- Modal Helpers ---
  // FIX #7: Shallow-clone itemToEdit to decouple from live state reference
  const openEdit = (item) => {
    setModalConfig({ itemToEdit: { ...item }, prefillData: null });
    setIsModalVisible(true);
  };

  const openAdd = (productId, locationId, uomCode, isSpecial = false) => {
    const prefillData = productId
      ? { productId, locationId, prefillUom: uomCode, isSpecial }
      : null;
    setModalConfig({ itemToEdit: null, prefillData });
    setIsModalVisible(true);
  };

  return (
    <div className="min-h-screen bg-slate-50/50 pb-12 font-sans">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* Header */}
      <div className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-20">
        <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <Zap className="text-indigo-600" /> Selling Price Management
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Manage standard pricing and promotional offers per branch.
              </p>
            </div>
            <div className="flex gap-3 w-full md:w-auto">
              <button
                onClick={() => setIsHistoryModalVisible(true)}
                className="flex-1 md:flex-none flex justify-center items-center gap-2 bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-medium px-4 py-2.5 rounded-xl transition-all"
              >
                <History size={18} />
                <span>History</span>
              </button>
              <button
                onClick={() => openAdd(null, null, null)}
                className="flex-1 md:flex-none flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl shadow-md shadow-indigo-200 transition-all active:scale-95"
              >
                <Plus size={18} /> Add New Price
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {/* Filters */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 grid md:grid-cols-3 gap-4 mb-6">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Product Name..."
              className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 transition-shadow text-sm"
              value={searchTerm}
              // FIX #6: page reset is handled by the useEffect above
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="relative">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <select
              value={selectedLocation}
              // FIX #6: page reset handled by useEffect above
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 transition-shadow text-sm appearance-none bg-white font-medium text-slate-700"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === "All" ? "All Locations" : loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <Loader />
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold">
                <tr>
                  <th className="px-6 py-4 w-1/4">Product & Location</th>
                  <th className="px-6 py-4 w-3/4">Pricing Configuration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentItems.length > 0 ? (
                  currentItems.map((group) => {
                    const allowedUomObjects = (
                      productUomsMap[group.productId] || []
                    ).sort((a, b) =>
                      (a.code || "").localeCompare(b.code || ""),
                    );
                    return (
                      <tr
                        key={group.uniqueKey}
                        className="hover:bg-slate-50/50 transition"
                      >
                        <td className="px-6 py-6 align-top">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-lg">
                              {group.productName}
                            </span>
                            <span className="flex items-center gap-1 text-slate-400 text-xs mt-1">
                              <MapPin size={12} /> {group.locationName}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 align-top">
                          <div className="flex flex-col gap-4">
                            {/* Standard Prices */}
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="text-[10px] font-bold text-slate-400 uppercase w-16">
                                Standard:
                              </span>
                              {allowedUomObjects.map((uomObj) => {
                                const priceItem =
                                  group.standardPrices[uomObj.code];
                                return priceItem ? (
                                  <div
                                    key={uomObj.code}
                                    className="relative group/card"
                                  >
                                    <button
                                      onClick={() => openEdit(priceItem)}
                                      className="flex flex-col items-center min-w-[100px] p-2 bg-white border-2 border-indigo-50 hover:border-indigo-500 rounded-lg shadow-sm transition-all"
                                    >
                                      <span className="text-[9px] font-bold text-slate-400 uppercase">
                                        {uomObj.name || uomObj.code}
                                      </span>
                                      <span className="font-bold text-slate-800">
                                        ₱{priceItem.vatInc.toLocaleString()}
                                      </span>
                                    </button>
                                    <button
                                      onClick={() => setAuditItem(priceItem)}
                                      className="absolute -top-2 -left-2 bg-amber-50 text-amber-500 rounded-full p-0.5 opacity-0 group-hover/card:opacity-100 transition-opacity shadow-sm"
                                      title="Audit Info"
                                    >
                                      <Clock size={11} />
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleSoftDelete(priceItem.id)
                                      }
                                      className="absolute -top-2 -right-2 bg-red-100 text-red-500 rounded-full p-0.5 opacity-0 group-hover/card:opacity-100 transition-opacity shadow-sm"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    key={uomObj.code}
                                    onClick={() =>
                                      openAdd(
                                        group.productId,
                                        group.locationId,
                                        uomObj.code,
                                      )
                                    }
                                    className="flex flex-col items-center justify-center min-w-[100px] h-[54px] border-2 border-dashed border-slate-200 rounded-lg text-slate-400 hover:border-indigo-400 hover:text-indigo-600 transition-all gap-1"
                                  >
                                    <Plus size={14} />
                                    <span className="text-[9px] font-bold uppercase">
                                      Add {uomObj.code}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            {/* Promos */}
                            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
                              <span className="text-[10px] font-bold text-orange-400 uppercase w-16 flex items-center gap-1">
                                <Zap size={10} /> Promos:
                              </span>
                              {group.promos.map((promo) => (
                                <div
                                  key={promo.id}
                                  className="relative group/promo"
                                >
                                  <button
                                    onClick={() => openEdit(promo)}
                                    className="flex flex-col px-3 py-2 bg-orange-50/50 border border-orange-200 hover:border-orange-400 rounded-lg transition-all"
                                  >
                                    <div className="flex justify-between gap-4">
                                      <span className="text-[9px] font-bold text-orange-600 uppercase">
                                        {promo.uom}
                                      </span>
                                      <span className="font-bold text-slate-800">
                                        ₱{promo.vatInc.toLocaleString()}
                                      </span>
                                    </div>
                                    <span className="text-[9px] text-slate-500 mt-0.5 font-medium">
                                      Ends:{" "}
                                      {new Date(
                                        promo.endDate,
                                      ).toLocaleDateString()}
                                    </span>
                                  </button>
                                  <button
                                    onClick={() => setAuditItem(promo)}
                                    className="absolute -top-2 -left-2 bg-amber-50 text-amber-500 rounded-full p-1 opacity-0 group-hover/promo:opacity-100 transition-opacity shadow-sm"
                                    title="Audit Info"
                                  >
                                    <Clock size={10} />
                                  </button>
                                  <button
                                    onClick={() => handleSoftDelete(promo.id)}
                                    className="absolute -top-2 -right-2 bg-white border border-red-100 text-red-500 rounded-full p-1 opacity-0 group-hover/promo:opacity-100 transition-opacity shadow-sm"
                                  >
                                    <Trash2 size={10} />
                                  </button>
                                </div>
                              ))}
                              <button
                                onClick={() =>
                                  openAdd(
                                    group.productId,
                                    group.locationId,
                                    "SPECIAL",
                                    true,
                                  )
                                }
                                className="flex items-center gap-1 px-3 py-2 text-[10px] font-bold text-orange-600 border border-orange-200 border-dashed rounded-lg hover:bg-orange-50 transition-all"
                              >
                                <Plus size={10} /> Add Promo
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan="2"
                      className="text-center py-10 text-slate-400"
                    >
                      No selling prices found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="p-4 border-t border-slate-100">
              <Pagination
                itemsPerPage={itemsPerPage}
                totalItems={filteredGroups.length}
                currentPage={currentPage}
                paginate={setCurrentPage}
              />
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {isModalVisible && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden">
            <AddSellingPrice
              onClose={() => {
                setIsModalVisible(false);
                fetchData();
              }}
              refreshData={fetchData}
              itemToEdit={modalConfig.itemToEdit}
              prefillData={modalConfig.prefillData}
            />
          </div>
        </div>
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
        title={`${auditItem?.productName} — ${auditItem?.uom}`}
        rows={buildAuditRows(auditItem)}
      />
    </div>
  );
};

export default AllSellingPriceHistories;
