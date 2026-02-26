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
  History, // Added
  RotateCcw, // Added
  Clock, // Added
  User, // Added
  XCircle, // Added
} from "lucide-react";
import { format } from "date-fns"; // Ensure date-fns is installed
import { useSelector } from "react-redux";

// Internal Imports
import AddProducts from "./AddProducts";
import Pagination from "../../Pagination";
import PrintBarcodeComponent from "./PrintBarcodeComponent";
import PrintSelectionModal from "./PrintSelectionModal";
import AuditInfoModal, { buildAuditRows } from "../../../shared/AuditInfoModal"; // ✅ Added
import { domain } from "../../../../security";
import noImage from "../../../../Images/noImage.jpg";
import { selectUserID } from "../../../../redux/IchthusSlice";

// Helper for date formatting
const formatDate = (dateString) => {
  if (!dateString) return "-";
  return format(new Date(dateString), "MMM dd, yyyy");
};

// ==========================================
// 1. DELETED HISTORY MODAL (Products Version)
// ==========================================
const DeletedHistoryModal = ({ isOpen, onClose, onRestore }) => {
  const [historyData, setHistoryData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [auditItem, setAuditItem] = useState(null); // Audit inside history

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      // Ensure your backend supports this endpoint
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
        {/* Header */}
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

        {/* Search */}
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

        {/* Content */}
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
              {/* Desktop Table */}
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

              {/* Mobile History Stack List */}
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

      {/* Audit Modal Inside History */}
      <AuditInfoModal
        isOpen={!!auditItem}
        onClose={() => setAuditItem(null)}
        title={auditItem?.productName}
        rows={buildAuditRows(auditItem)}
      />
    </div>
  );
};

// ==========================================
// 2. MOBILE CARD COMPONENT
// ==========================================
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

// ==========================================
// 3. MAIN COMPONENT (ALL PRODUCTS)
// ==========================================
const AllProducts = () => {
  const currentUserID = useSelector(selectUserID);

  // --- STATE MANAGEMENT ---
  const [productData, setProductData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [productToEdit, setProductToEdit] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false); // ✅ Added
  const [auditItem, setAuditItem] = useState(null); // ✅ Added

  // UI States
  const [selectedDescription, setSelectedDescription] = useState("");
  const [selectedImage, setSelectedImage] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filteredProducts, setFilteredProducts] = useState([]);

  // Printing States
  const [printModalVisible, setPrintModalVisible] = useState(false);
  const [selectedProductsForPrint, setSelectedProductsForPrint] = useState([]);
  const [barcodeToPrint, setBarcodeToPrint] = useState(null);

  const printBarcodeRef = useRef();

  // --- DATA FETCHING ---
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
      console.error("Error fetching data:", error);
      toast.error("Failed to fetch products.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // --- SEARCH FILTERING ---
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

  // --- ACTIONS ---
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
    } catch (error) {
      console.error("Error deleting product:", error);
      toast.error("Failed to delete product.");
    }
  };

  // ✅ Restore Function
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

  // --- PRINT LOGIC ---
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

  // --- PAGINATION ---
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

  return (
    <div className="min-h-screen pb-12 ">
      <ToastContainer position="top-right" autoClose={3000} />

      {/* --- Header --- */}
      <div className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-20">
        <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                <Package className="text-indigo-600" /> Product Dashboard
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Manage inventory items, barcodes, and configurations.
              </p>
            </div>
            <div className="flex gap-2">
              {/* ✅ History Button */}
              <button
                onClick={() => setIsHistoryModalVisible(true)}
                className="flex items-center gap-2 bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm font-semibold px-4 py-2.5 rounded-lg transition-all"
              >
                <History size={18} />
                <span className="hidden sm:inline">History</span>
              </button>

              <button
                onClick={handlePrintAll}
                className="flex items-center gap-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold px-4 py-2.5 rounded-lg shadow-sm transition-all"
              >
                <Printer size={18} />
                <span className="hidden sm:inline">Print All</span>
              </button>
              <button
                onClick={() => openModal()}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-5 py-2.5 rounded-lg shadow-sm transition-all"
              >
                <Plus size={18} />
                Add Product
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-[95%] mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        {/* --- Stats Cards --- */}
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

        {/* --- Filters --- */}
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

        {/* --- Content --- */}
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader className="animate-spin text-indigo-500" size={40} />
          </div>
        ) : (
          <>
            {/* Desktop View */}
            <div className="hidden md:block bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <table className="w-full text-sm text-left text-slate-600">
                <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-4">Product </th>
                    <th className="px-6 py-4">Codes</th>
                    <th className="px-6 py-4">Classification</th>
                    <th className="px-6 py-4 text-center">Details</th>
                    <th className="px-6 py-4 text-center">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentProducts.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 transition">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-800">
                            {item.productName}
                          </span>
                        </div>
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
                        <div className="font-medium">
                          {item.brandName || "-"}
                        </div>
                        <div className="text-slate-400">
                          {item.categoryName || "Uncategorized"}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        {item.description && item.description.length > 0 ? (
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
                          {/* ✅ Audit Button */}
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

            {/* Mobile View */}
            <div className="md:hidden grid grid-cols-1 gap-4">
              {currentProducts.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  onEdit={openModal}
                  onDelete={deleteProduct}
                  onPrint={handlePrint}
                  onAudit={setAuditItem} // ✅ Passed audit handler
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
      </div>

      {/* --- Modals and Hidden Components --- */}

      {/* Hidden Print Component */}
      <div style={{ display: "none" }}>
        <PrintBarcodeComponent ref={printBarcodeRef} barcode={barcodeToPrint} />
      </div>

      {/* Edit/Add Modal */}
      {isModalVisible && (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm z-50 p-4 animate-in fade-in duration-200">
          <AddProducts
            onClose={closeModal}
            refreshData={fetchData}
            productToEdit={productToEdit}
          />
        </div>
      )}

      {/* Image Preview Modal */}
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

      {/* Description Modal */}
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

      {/* Batch Print Modal */}
      <PrintSelectionModal
        visible={printModalVisible}
        products={filteredProducts}
        selectedProducts={selectedProductsForPrint}
        onClose={() => setPrintModalVisible(false)}
        onPrint={handlePrintSelected}
        onCheckboxChange={(selection) => setSelectedProductsForPrint(selection)}
      />

      {/* ✅ History Modal */}
      <DeletedHistoryModal
        isOpen={isHistoryModalVisible}
        onClose={() => {
          setIsHistoryModalVisible(false);
          fetchData();
        }}
        onRestore={handleRestore}
      />

      {/* ✅ Audit Trail Modal */}
      <AuditInfoModal
        isOpen={!!auditItem}
        onClose={() => setAuditItem(null)}
        title={auditItem?.productName}
        rows={buildAuditRows(auditItem)}
      />
    </div>
  );
};

export default AllProducts;
