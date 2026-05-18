import React, { useCallback, useEffect, useState, useMemo } from "react";
import Loader from "../../../loader/Loader";
import { toast } from "react-toastify";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import {
  SET_PriceTypeConfig,
  selectPriceTypeConfig,
} from "../../../../redux/IchthusSlice";
import { domain } from "../../../../security";
import OrderFinancialSummary from "./OrderFinancialSummary";
import { ImPlus } from "react-icons/im";
import {
  FaTimes,
  FaSave,
  FaArrowRight,
  FaShoppingCart,
  FaPaperclip,
  FaTrash,
  FaEye,
  FaMapMarkerAlt,
  FaUser,
  FaBoxOpen,
  FaMinus,
  FaCheck,
  FaEdit,
  FaPercentage,
} from "react-icons/fa";
import {
  Search,
  MapPin,
  AlertCircle,
  Package,
  ChevronDown,
  Loader2,
  Settings2,
  SlidersHorizontal,
} from "lucide-react";
import AddSalesOrderAdvancedSearch from "./AddSalesOrderAdvancedSearch";

// --- COMPACT AESTHETIC CLASSES ---
const inputClass =
  "block w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-900 transition-all focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 outline-none";
const labelClass =
  "mb-1 ml-0.5 block text-[10px] font-black uppercase tracking-widest text-gray-500";
const readOnlyBox =
  "flex items-center gap-3 p-2 bg-slate-50 rounded-lg border border-slate-100";

// --- PRICE TYPE DEFINITIONS ---
const ALL_PRICE_TYPES = [
  {
    configKey: "showVatInc",
    field: "vatInc",
    label: "VAT Inc",
    fullLabel: "VAT Inclusive",
    highlightClass:
      "bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold",
    activeHeaderClass: "text-indigo-700 bg-indigo-50/50 font-extrabold",
  },
  {
    configKey: "showVatEx",
    field: "vatEx",
    label: "VAT Ex",
    fullLabel: "VAT Exclusive",
    highlightClass: "bg-blue-50 text-blue-700 border border-blue-200 font-bold",
    activeHeaderClass: "text-blue-700 bg-blue-50/50 font-extrabold",
  },
  {
    configKey: "showReseller",
    field: "reseller",
    label: "Reseller",
    fullLabel: "Reseller Price",
    highlightClass:
      "bg-violet-50 text-violet-700 border border-violet-200 font-bold",
    activeHeaderClass: "text-violet-700 bg-violet-50/50 font-extrabold",
  },
  {
    configKey: "showZeroRated",
    field: "zeroRated",
    label: "Zero Rated",
    fullLabel: "Zero Rated",
    highlightClass:
      "bg-amber-50 text-amber-700 border border-amber-200 font-bold",
    activeHeaderClass: "text-amber-700 bg-amber-50/50 font-extrabold",
  },
];

// --- HELPERS ---
const currencyFormatter = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
});
const fmt = (val) => currencyFormatter.format(val ?? 0);

const computeDiscount = (qty, unitPrice, discountType, discountValue) => {
  const unitTotal = (parseFloat(qty) || 0) * (parseFloat(unitPrice) || 0);
  const val = parseFloat(discountValue) || 0;
  let discountAmount = 0;
  if (discountType === "%") {
    discountAmount = unitTotal * (Math.min(val, 100) / 100);
  } else {
    discountAmount = Math.min(val, unitTotal);
  }
  const lineTotal = Math.max(0, unitTotal - discountAmount);
  return { discountAmount, lineTotal };
};

const defaultDiscountFields = {
  discountType: "%",
  discountValue: 0,
  discountAmount: 0,
};

const calculateTotals = (items, shippingCost, hasVat, hasEwt) => {
  const subtotal = items.reduce(
    (acc, item) => acc + (parseFloat(item.lineTotal) || 0),
    0,
  );
  let vatAmt = 0,
    ewtAmt = 0,
    netOfVat = subtotal;
  if (hasVat) {
    netOfVat = subtotal / 1.12;
    vatAmt = netOfVat * 0.12;
  }
  if (hasEwt) {
    const taxBase = hasVat ? netOfVat : subtotal;
    ewtAmt = taxBase * 0.01;
  }
  const grandTotal = subtotal + (parseFloat(shippingCost) || 0) - ewtAmt;
  return { subtotal, grandTotal, vatAmt, ewtAmt, netOfVat };
};

// --- STEP INDICATOR ---
const StepIndicator = ({ step, isEditMode }) => {
  if (isEditMode) return null;
  return (
    <div className="flex items-center gap-2">
      {[
        { n: 1, label: "Select Products" },
        { n: 2, label: "Order Details" },
      ].map((s, i) => (
        <React.Fragment key={s.n}>
          <div className="flex items-center gap-2">
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black transition-all ${step === s.n ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : step > s.n ? "bg-green-500 text-white" : "bg-gray-200 text-gray-400"}`}
            >
              {step > s.n ? <FaCheck size={9} /> : s.n}
            </div>
            <span
              className={`text-xs font-bold hidden sm:inline transition-colors ${step === s.n ? "text-indigo-600" : step > s.n ? "text-green-600" : "text-gray-400"}`}
            >
              {s.label}
            </span>
          </div>
          {i < 1 && (
            <div
              className={`w-8 h-0.5 rounded-full transition-colors ${step > 1 ? "bg-green-400" : "bg-gray-200"}`}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

// --- PRODUCT ROW (For Direct Mode) ---
const ProductRow = ({
  group,
  selectedItems,
  onAdd,
  onRemove,
  activePriceTypes,
  priceType,
  isMobile,
}) => {
  const [selectedVariantId, setSelectedVariantId] = useState(group[0].uniqueId);
  const activeItem =
    group.find((i) => i.uniqueId === selectedVariantId) || group[0];
  const qtyInSelection = selectedItems
    .filter((s) => s.uniqueId === activeItem.uniqueId)
    .reduce((sum, s) => sum + s.quantity, 0);

  const hasNoStock = activeItem.stockCount <= 0;
  const isBackorder = qtyInSelection > activeItem.stockCount;
  const isPromo = activeItem.priceType === "PROMO";

  const renderVariantSelector = () =>
    group.length === 1 ? (
      <span className="text-gray-600 font-medium text-xs">
        {activeItem.uomName}
      </span>
    ) : (
      <select
        className="border border-gray-300 rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-indigo-400 bg-white cursor-pointer"
        value={activeItem.uniqueId}
        onChange={(e) => setSelectedVariantId(e.target.value)}
        onClick={(e) => e.stopPropagation()}
      >
        {group.map((v) => (
          <option key={v.uniqueId} value={v.uniqueId}>
            {v.uomName}
          </option>
        ))}
      </select>
    );

  const AddRemoveControls = () =>
    qtyInSelection > 0 ? (
      <div className="flex items-center justify-center gap-1.5">
        <button
          onClick={() => onRemove(activeItem)}
          className="w-6 h-6 bg-gray-100 hover:bg-red-100 hover:text-red-600 text-gray-500 rounded-lg flex items-center justify-center transition-all"
        >
          <FaMinus size={9} />
        </button>
        <span
          className={`text-sm font-black w-6 text-center ${isBackorder ? "text-amber-600" : "text-indigo-700"}`}
          title={
            isBackorder ? "Quantity exceeds available stock (Backorder)" : ""
          }
        >
          {qtyInSelection}
        </span>
        <button
          onClick={() => onAdd(activeItem)}
          className="w-6 h-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg flex items-center justify-center transition-all"
        >
          <ImPlus size={9} />
        </button>
      </div>
    ) : (
      <button
        onClick={() => onAdd(activeItem)}
        className="p-2 rounded-lg transition-all text-gray-600 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95"
      >
        <ImPlus size={15} />
      </button>
    );

  if (isMobile) {
    return (
      <div className="border border-gray-200 rounded-xl shadow-sm p-3 bg-white">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
              <p className="font-bold text-xs text-gray-800 leading-tight">
                {activeItem.productName}
              </p>
              {isPromo && (
                <span className="bg-emerald-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                  PROMO
                </span>
              )}
              {hasNoStock && (
                <span
                  className="bg-amber-100 text-amber-700 border border-amber-200 text-[9px] font-bold px-1.5 py-0.5 rounded"
                  title="This item will be backordered"
                >
                  NO STOCK
                </span>
              )}
            </div>
            <p className="text-gray-400 text-[10px] font-mono">
              {activeItem.itemCode}
            </p>
          </div>
          {qtyInSelection > 0 && (
            <span
              className={`text-white text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${isBackorder ? "bg-amber-500" : "bg-indigo-600"}`}
            >
              ×{qtyInSelection}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {activePriceTypes.map(
            (pt) =>
              activeItem[pt.field] != null && (
                <span
                  key={pt.field}
                  className={`text-[10px] px-2 py-0.5 rounded font-semibold border ${pt.field === priceType ? pt.highlightClass : "bg-gray-50 text-gray-500 border-gray-200"}`}
                >
                  {pt.label}: {fmt(activeItem[pt.field])}
                </span>
              ),
          )}
        </div>
        <div className="flex items-center justify-between border-t border-gray-100 pt-2">
          <div className="flex items-center gap-2">
            {renderVariantSelector()}
            <span
              className={`text-[10px] font-semibold ${hasNoStock ? "text-amber-500" : "text-gray-400"}`}
            >
              {hasNoStock
                ? "0 in stock (Backorder)"
                : `${activeItem.stockCount} in stock`}
            </span>
          </div>
          <AddRemoveControls />
        </div>
      </div>
    );
  }

  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50/50 transition-colors">
      <td className="py-2 px-6">
        <p className="font-bold text-gray-800 text-sm">
          {activeItem.productName}
        </p>
        <p className="text-gray-400 text-[10px] font-mono">
          {activeItem.itemCode}
        </p>
      </td>
      <td className="py-2 px-6 text-center">{renderVariantSelector()}</td>
      <td className="py-2 px-6 text-center">
        <span
          className={`px-2 py-0.5 rounded text-[10px] font-bold ${isPromo ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}`}
        >
          {activeItem.priceType || "REG"}
        </span>
      </td>
      {activePriceTypes.map((pt) => (
        <td
          key={pt.field}
          className={`py-2 px-3 text-center ${pt.field === priceType ? "bg-blue-50/30" : ""}`}
        >
          {activeItem[pt.field] != null ? (
            <span
              className={`px-2.5 py-1 rounded-md text-xs border ${pt.field === priceType ? pt.highlightClass : "text-gray-600 border-transparent font-medium"}`}
            >
              {fmt(activeItem[pt.field])}
            </span>
          ) : (
            <span className="text-gray-200 text-xs">—</span>
          )}
        </td>
      ))}
      <td className="py-2 px-6 text-center">
        <div className="flex flex-col items-center">
          <span
            className={`px-2 py-0.5 rounded text-[11px] font-bold ${hasNoStock ? "bg-amber-100 text-amber-700 border border-amber-200" : "bg-gray-100 text-gray-600"}`}
          >
            {activeItem.stockCount}
          </span>
          {hasNoStock && (
            <span className="text-[9px] text-amber-600 font-bold mt-0.5">
              ALLOW B.O.
            </span>
          )}
        </div>
      </td>
      <td className="py-2 px-6 text-center">
        <AddRemoveControls />
      </td>
    </tr>
  );
};

// ── DISCOUNT CELL COMPONENT ───────────────────────────────────────────────────
const DiscountCell = ({ item, index, onLineItemChange }) => {
  const unitTotal =
    (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0);
  const hasDiscount = (parseFloat(item.discountValue) || 0) > 0;

  return (
    <div className="flex items-center gap-1">
      <select
        value={item.discountType || "%"}
        onChange={(e) =>
          onLineItemChange(index, "discountType", e.target.value)
        }
        className={`h-[30px] rounded-lg border text-[11px] font-black cursor-pointer outline-none transition-all px-1.5 appearance-none
          ${
            hasDiscount
              ? "border-rose-300 bg-rose-50 text-rose-700"
              : "border-gray-200 bg-gray-50 text-gray-500 hover:border-gray-300"
          }`}
        title="Discount type: Percentage or Fixed Amount"
      >
        <option value="%">%</option>
        <option value="AMOUNT">₱</option>
      </select>

      <div className="relative">
        <input
          type="number"
          min="0"
          max={item.discountType === "%" ? 100 : unitTotal}
          step="0.01"
          value={item.discountValue || ""}
          placeholder="0"
          onChange={(e) =>
            onLineItemChange(index, "discountValue", e.target.value)
          }
          className={`w-20 h-[30px] rounded-lg border text-xs font-bold text-right pr-2 pl-2 outline-none transition-all
            ${
              hasDiscount
                ? "border-rose-300 bg-rose-50 text-rose-700 focus:ring-1 focus:ring-rose-200"
                : "border-gray-200 bg-gray-50 text-gray-600 focus:border-indigo-300 focus:bg-white focus:ring-1 focus:ring-indigo-100"
            }`}
          title={
            item.discountType === "%"
              ? "Enter percentage (0–100)"
              : "Enter fixed discount amount"
          }
        />
      </div>

      {hasDiscount && (
        <span className="text-[9px] font-black text-rose-600 bg-rose-50 border border-rose-200 rounded px-1 py-0.5 whitespace-nowrap">
          -{fmt(item.discountAmount || 0)}
        </span>
      )}
    </div>
  );
};

// --- MAIN COMPONENT ---
const AddSalesOrder = ({ onClose, sourceQuote, refreshData, soData }) => {
  const dispatch = useDispatch();
  const priceTypeConfig = useSelector(selectPriceTypeConfig);

  const isEditMode = !!soData;
  const [step, setStep] = useState(isEditMode ? 2 : 1);
  const [isAdvancedSearchOpen, setIsAdvancedSearchOpen] = useState(false);
  const [advancedFilters, setAdvancedFilters] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingBase, setIsFetchingBase] = useState(true);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isConfigLoading, setIsConfigLoading] = useState(false);

  const [approvers, setApprovers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [locations, setLocations] = useState([]);
  const [pricelists, setPricelists] = useState([]);
  const [quoteDetails, setQuoteDetails] = useState(null);

  const [priceType, setPriceType] = useState("");
  const [selectedProductIds, setSelectedProductIds] = useState(new Set());
  const [selectedItems, setSelectedItems] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [selectedLocationName, setSelectedLocationName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [imagePreview, setImagePreview] = useState(null);
  const [fileName, setFileName] = useState("");

  // ── FORM STATE ────────────────────────────────────────────────────────────
  const [formData, setFormData] = useState(() => {
    if (isEditMode && soData) {
      return {
        salesOrderNumber: soData.salesOrderNumber || "Auto-Generated",
        salesQuotationId: soData.salesQuotationId || 0,
        date: soData.date
          ? soData.date.split("T")[0]
          : new Date().toISOString().split("T")[0],
        deliveryDate: soData.deliveryDate
          ? soData.deliveryDate.split("T")[0]
          : "",
        status: soData.status || "Draft",
        remarks: soData.remarks || "",
        locationId: soData.locationId || "",
        locationName: soData.locationName || "",
        customerId: soData.customerId ? String(soData.customerId) : "",
        customerName: soData.customerName || "",
        shippingAddress: soData.shippingAddress || "",
        approverId: soData.approverId ? String(soData.approverId) : "",
        shippingCost: soData.shippingCost || 0,
        hasVat: soData.hasVat || false,
        hasEwt: soData.hasEwt || false,
        vatAmount: soData.vatAmount || 0,
        ewtAmount: soData.ewtAmount || 0,
        vatableAmount: soData.vatableAmount || 0,
        totalAmount: soData.totalAmount || 0,
        poImage: soData.poImage || null,
        salesOrderItems: (soData.salesOrderItems || []).map((item, index) => {
          const discountType = item.discountType || "%";
          const discountValue = item.discountValue || 0;
          const { discountAmount, lineTotal } = computeDiscount(
            item.quantity || 0,
            item.unitPrice || 0,
            discountType,
            discountValue,
          );
          return {
            ...item,
            lineNumber: index + 1,
            lineTotal: item.lineTotal != null ? item.lineTotal : lineTotal,
            conversionRate: item.conversionRate || 1,
            priceType: item.priceType || "N/A",
            maxQty: item.maxQty ?? item.quantity + 9999, // Allows free editing above original quantity
            discountType,
            discountValue,
            discountAmount: item.discountAmount ?? discountAmount,
          };
        }),
      };
    }
    return {
      salesOrderNumber: "Auto-Generated",
      salesQuotationId: 0,
      date: new Date().toISOString().split("T")[0],
      deliveryDate: "",
      status: "Draft",
      remarks: "",
      locationId: "",
      locationName: "",
      customerId: "",
      customerName: "",
      shippingAddress: "",
      approverId: "",
      shippingCost: 0,
      hasVat: false,
      hasEwt: false,
      vatAmount: 0,
      ewtAmount: 0,
      vatableAmount: 0,
      totalAmount: 0,
      poImage: null,
      salesOrderItems: [],
    };
  });

  const totalSelectedQty = selectedItems.reduce((s, i) => s + i.quantity, 0);

  const activePriceTypes = useMemo(
    () => ALL_PRICE_TYPES.filter((pt) => priceTypeConfig[pt.configKey]),
    [priceTypeConfig],
  );

  useEffect(() => {
    if (activePriceTypes.length > 0) {
      const currentIsStillValid = activePriceTypes.some(
        (pt) => pt.field === priceType,
      );
      if (!currentIsStillValid) setPriceType(activePriceTypes[0].field);
    }
  }, [activePriceTypes, priceType]);

  const groupedProducts = useMemo(() => {
    let filtered = pricelists;

    // 1. Text Search filtering
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          (item.productName && item.productName.toLowerCase().includes(q)) ||
          (item.itemCode && item.itemCode.toLowerCase().includes(q)) ||
          (item.barCode && item.barCode.toLowerCase().includes(q)),
      );
    }

    // 2. Advanced Filters filtering
    if (advancedFilters) {
      if (advancedFilters.categories?.length > 0) {
        filtered = filtered.filter((item) =>
          advancedFilters.categories.includes(item.categoryName),
        );
      }
      if (advancedFilters.categoriesTwo?.length > 0) {
        filtered = filtered.filter((item) =>
          advancedFilters.categoriesTwo.includes(item.categoryTwoName),
        );
      }
      if (advancedFilters.categoriesThree?.length > 0) {
        filtered = filtered.filter((item) =>
          advancedFilters.categoriesThree.includes(item.categoryThreeName),
        );
      }
      if (advancedFilters.categoriesFour?.length > 0) {
        filtered = filtered.filter((item) =>
          advancedFilters.categoriesFour.includes(item.categoryFourName),
        );
      }
      if (advancedFilters.categoriesFive?.length > 0) {
        filtered = filtered.filter((item) =>
          advancedFilters.categoriesFive.includes(item.categoryFiveName),
        );
      }
      if (advancedFilters.brands?.length > 0) {
        filtered = filtered.filter((item) =>
          advancedFilters.brands.includes(item.brandName),
        );
      }
      if (advancedFilters.priceRange && priceType) {
        const [min, max] = advancedFilters.priceRange;
        filtered = filtered.filter((item) => {
          const price = parseFloat(item[priceType]) || 0;
          return price >= min && price <= max;
        });
      }
    }

    // 3. Group by ProductId
    return Object.values(
      filtered.reduce((acc, item) => {
        if (!acc[item.productId]) acc[item.productId] = [];
        acc[item.productId].push(item);
        return acc;
      }, {}),
    );
  }, [pricelists, searchQuery, advancedFilters, priceType]);

  // ── FETCHES ───────────────────────────────────────────────────────────────
  useEffect(() => {
    const fetchBaseData = async () => {
      setIsFetchingBase(true);
      try {
        const approverRes = await axios.get(`${domain}/api/Approvers`);
        setApprovers(approverRes.data);
        if (!sourceQuote) {
          const [custRes, locRes] = await Promise.all([
            axios.get(`${domain}/api/Customers`),
            axios.get(`${domain}/api/Locations`),
          ]);
          setCustomers(custRes.data);
          setLocations(locRes.data);
        }
      } catch (error) {
        toast.error("Failed to load base form data.");
      } finally {
        setIsFetchingBase(false);
      }
    };
    fetchBaseData();
  }, [sourceQuote]);

  const fetchPriceConfig = useCallback(
    async (locationId) => {
      if (!locationId) return;
      setIsConfigLoading(true);
      try {
        const res = await axios.get(
          `${domain}/api/PersonalizedPricing?locationId=${locationId}`,
        );
        const configs = res.data;
        let matched = null;
        if (Array.isArray(configs) && configs.length > 0) {
          matched =
            configs.find((c) => c.locationId === locationId) ||
            configs.find((c) => !c.locationId) ||
            configs[0];
        }
        if (matched) {
          dispatch(
            SET_PriceTypeConfig({
              showVatInc: matched.showVatInc,
              showVatEx: matched.showVatEx,
              showReseller: matched.showReseller,
              showZeroRated: matched.showZeroRated,
              configName: matched.configName,
            }),
          );
        } else {
          const globalRes = await axios.get(
            `${domain}/api/PersonalizedPricing`,
          );
          const globalConfigs = globalRes.data;
          const globalMatch = Array.isArray(globalConfigs)
            ? globalConfigs.find((c) => !c.locationId) || globalConfigs[0]
            : null;
          if (globalMatch) {
            dispatch(
              SET_PriceTypeConfig({
                showVatInc: globalMatch.showVatInc,
                showVatEx: globalMatch.showVatEx,
                showReseller: globalMatch.showReseller,
                showZeroRated: globalMatch.showZeroRated,
                configName: globalMatch.configName,
              }),
            );
          }
        }
      } catch {
        // Silently fail
      } finally {
        setIsConfigLoading(false);
      }
    },
    [dispatch],
  );

  const fetchQuoteDetails = useCallback(
    async (id) => {
      setIsLoadingProducts(true);
      try {
        const response = await axios.get(`${domain}/api/SalesQuotations/${id}`);
        const data = response.data;
        if (data.status === "Cancelled" || data.status === "Converted") {
          toast.info(`Quotation is already ${data.status}.`);
          onClose();
          return;
        }
        setQuoteDetails(data);
        setSelectedProductIds(new Set(data.quotationProducts.map((p) => p.id)));
      } catch (error) {
        toast.error("Failed to load quotation details.");
        onClose();
      } finally {
        setIsLoadingProducts(false);
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (sourceQuote?.id) fetchQuoteDetails(sourceQuote.id);
  }, [sourceQuote, fetchQuoteDetails]);

  useEffect(() => {
    if (sourceQuote || isEditMode || !selectedLocationId) {
      setPricelists([]);
      return;
    }
    const fetchDirectProducts = async () => {
      setIsLoadingProducts(true);
      try {
        const res = await axios.get(
          `${domain}/api/Products/pos-pricelist-by-location?locationId=${selectedLocationId}`,
        );
        setPricelists(res.data);
      } catch {
        toast.error("Failed to load products.");
        setPricelists([]);
      } finally {
        setIsLoadingProducts(false);
      }
    };
    fetchDirectProducts();
  }, [selectedLocationId, sourceQuote, isEditMode]);

  // Recalculate totals reactively
  useEffect(() => {
    const { grandTotal, vatAmt, ewtAmt, netOfVat } = calculateTotals(
      formData.salesOrderItems,
      formData.shippingCost,
      formData.hasVat,
      formData.hasEwt,
    );
    setFormData((prev) => ({
      ...prev,
      totalAmount: grandTotal,
      vatAmount: vatAmt,
      ewtAmount: ewtAmt,
      vatableAmount: netOfVat,
    }));
  }, [
    formData.salesOrderItems,
    formData.shippingCost,
    formData.hasVat,
    formData.hasEwt,
  ]);

  // ── HANDLERS – Step 1 ─────────────────────────────────────────────────────
  const handleLocationChange = (e) => {
    const id = Number(e.target.value);
    const loc = locations.find((l) => l.id === id);
    if (selectedItems.length > 0) {
      if (
        !window.confirm(
          "Changing location will clear your selection. Continue?",
        )
      )
        return;
      setSelectedItems([]);
    }
    setSelectedLocationId(id);
    setSelectedLocationName(loc?.locationName || "");
    setSearchQuery("");
    fetchPriceConfig(id);
  };

  const handlePriceTypeChange = (e) => {
    const selected = e.target.value;
    if (selectedItems.length > 0) {
      if (
        !window.confirm(
          "Changing price type will clear your current selection. Continue?",
        )
      )
        return;
      setSelectedItems([]);
    }
    setPriceType(selected);
  };

  const handleAdd = useCallback(
    (product) => {
      if (!priceType) return toast.error("Please select a Price Type first.");
      const price = product[priceType];
      setSelectedItems((prev) => {
        const idx = prev.findIndex((i) => i.uniqueId === product.uniqueId);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: updated[idx].quantity + 1,
            lineTotal: (updated[idx].quantity + 1) * price,
          };
          return updated;
        }
        return [
          ...prev,
          {
            uniqueId: product.uniqueId,
            productId: product.productId,
            productName: product.productName,
            itemCode: product.itemCode,
            quantity: 1,
            unitPrice: price,
            uomId: product.uomId,
            uom: product.uomName,
            conversionRate: product.conversionRate || 1,
            hasSerial: product.hasSerial,
            lineTotal: price,
            priceType: priceType,
          },
        ];
      });
    },
    [priceType],
  );

  const handleRemove = useCallback((product) => {
    setSelectedItems((prev) => {
      const idx = prev.findIndex((i) => i.uniqueId === product.uniqueId);
      if (idx < 0) return prev;
      if (prev[idx].quantity <= 1) return prev.filter((_, i) => i !== idx);
      const updated = [...prev];
      updated[idx] = {
        ...updated[idx],
        quantity: updated[idx].quantity - 1,
        lineTotal: (updated[idx].quantity - 1) * updated[idx].unitPrice,
      };
      return updated;
    });
  }, []);

  // ── STEP 1 → STEP 2 TRANSITION ────────────────────────────────────────────
  const handleProceedToForm = () => {
    let mappedItems = [];
    let autoHasVat = false;
    let autoHasEwt = false;

    if (sourceQuote) {
      if (selectedProductIds.size === 0)
        return toast.warn("Select at least one product.");
      const itemsFromQuote = quoteDetails.quotationProducts.filter((item) =>
        selectedProductIds.has(item.id),
      );
      mappedItems = itemsFromQuote.map((item, index) => ({
        lineNumber: index + 1,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.price,
        uomId: item.uomId,
        uom: item.uom,
        conversionRate: item.conversionRate || 1,
        hasSerial: item.hasSerial,
        lineTotal: item.subtotal,
        priceType: item.priceType || "N/A",
        ...defaultDiscountFields,
      }));
      autoHasEwt = quoteDetails.customer?.ewt || false;
      setFormData((prev) => ({
        ...prev,
        salesQuotationId: quoteDetails.id,
        locationId: quoteDetails.locationId,
        locationName: quoteDetails.locationName,
        customerId: quoteDetails.customer?.id,
        customerName: quoteDetails.customer?.customerName,
        shippingAddress: quoteDetails.customer?.address,
        remarks: `From Quote #${quoteDetails.quoteNumber}`,
      }));
    } else {
      if (!selectedLocationId) return toast.warn("Select a location first.");
      if (!priceType) return toast.warn("Select a price type first.");
      if (selectedItems.length === 0)
        return toast.warn("Select at least one product.");
      mappedItems = selectedItems.map((item, index) => ({
        ...item,
        lineNumber: index + 1,
        ...defaultDiscountFields,
      }));
      setFormData((prev) => ({
        ...prev,
        locationId: selectedLocationId,
        locationName: selectedLocationName,
      }));
    }

    autoHasVat = mappedItems.some(
      (item) => item.priceType === "vatInc" || item.priceType === "showVatInc",
    );

    setFormData((prev) => ({
      ...prev,
      salesOrderItems: mappedItems,
      hasVat: autoHasVat,
      hasEwt: autoHasEwt || prev.hasEwt,
    }));
    setStep(2);
  };

  // ── HANDLERS – Step 2 ─────────────────────────────────────────────────────
  const handleCustomerChange = (e) => {
    const id = e.target.value;
    const customer = customers.find((c) => String(c.id) === id);
    setFormData((prev) => ({
      ...prev,
      customerId: id,
      customerName: customer?.customerName || "",
      shippingAddress: customer?.address || prev.shippingAddress,
      hasEwt: customer?.ewt || false,
    }));
  };

  const handleFinancialUpdate = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  // ── LINE ITEM CHANGE ──────────────────────────────────────────────────────
  const handleLineItemChange = (index, field, value) => {
    const updatedItems = [...formData.salesOrderItems];
    const lineItem = { ...updatedItems[index], [field]: value };

    const qty =
      parseFloat(field === "quantity" ? value : lineItem.quantity) || 0;

    // Check if the modified field is unitPrice, otherwise take the existing unitPrice
    const unitPrice =
      parseFloat(field === "unitPrice" ? value : lineItem.unitPrice) || 0;

    const discountType =
      field === "discountType" ? value : lineItem.discountType || "%";
    const discountValue =
      field === "discountValue" ? value : lineItem.discountValue || 0;

    const { discountAmount, lineTotal } = computeDiscount(
      qty,
      unitPrice,
      discountType,
      discountValue,
    );

    lineItem.unitPrice = unitPrice;
    lineItem.discountType = discountType;
    lineItem.discountValue = discountValue;
    lineItem.discountAmount = discountAmount;
    lineItem.lineTotal = lineTotal;

    updatedItems[index] = lineItem;
    setFormData((prev) => ({ ...prev, salesOrderItems: updatedItems }));
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      setImagePreview(URL.createObjectURL(file));
      setFileName(file.name);
      const reader = new FileReader();
      reader.onload = () =>
        setFormData((prev) => ({
          ...prev,
          poImage: reader.result.split(",")[1],
        }));
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (!formData.customerId && !sourceQuote)
      return toast.error("Please select a customer.");
    if (!formData.deliveryDate)
      return toast.error("Delivery Date is required.");
    if (!formData.approverId) return toast.error("Select an Approver.");
    if (!formData.shippingAddress)
      return toast.error("Shipping Address is required.");

    const confirmMsg = isEditMode
      ? "Save changes to this Sales Order?"
      : "Create Sales Order? Serials and stock will be assigned when a Delivery Order is made.";
    if (!window.confirm(confirmMsg)) return;

    setIsLoading(true);

    try {
      const finalItems = formData.salesOrderItems.map((item) => ({
        productId: item.productId,
        quantity: parseFloat(item.quantity) || 0,
        unitPrice: parseFloat(item.unitPrice) || 0,
        lineTotal: parseFloat(item.lineTotal) || 0,
        uomId: item.uomId,
        conversionRate: item.conversionRate || 1,
        priceType: item.priceType,
        discountType: item.discountType || "%",
        discountValue: parseFloat(item.discountValue) || 0,
        discountAmount: parseFloat(item.discountAmount) || 0,
        serialNumbers: [],
      }));

      const payload = {
        ...formData,
        customerId: parseInt(formData.customerId) || null,
        locationId: parseInt(formData.locationId) || null,
        approverId: parseInt(formData.approverId) || null,
        salesQuotationId: parseInt(formData.salesQuotationId) || 0,
        totalAmount: parseFloat(formData.totalAmount) || 0,
        shippingCost: parseFloat(formData.shippingCost) || 0,
        vatAmount: formData.hasVat ? parseFloat(formData.vatAmount) || 0 : 0,
        ewtAmount: formData.hasEwt ? parseFloat(formData.ewtAmount) || 0 : 0,
        vatableAmount: parseFloat(formData.vatableAmount) || 0,
        salesOrderItems: finalItems,
      };

      if (isEditMode) {
        await axios.put(`${domain}/api/SalesOrders/${soData.id}`, payload);
        toast.success("Sales Order updated successfully!");
      } else {
        await axios.post(`${domain}/api/SalesOrders`, payload);
        toast.success(
          "Sales Order created! Serials will be assigned at Delivery Order.",
        );
      }

      if (refreshData) refreshData();
      onClose();
    } catch (error) {
      console.error(error);
      toast.error(
        error.response?.data?.message ||
          (isEditMode
            ? "Failed to update Sales Order."
            : "Failed to create Sales Order."),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const rawSubtotal = useMemo(
    () => calculateTotals(formData.salesOrderItems, 0, false, false).subtotal,
    [formData.salesOrderItems],
  );

  const headerTitle = isEditMode
    ? `Edit ${soData.salesOrderNumber}`
    : step === 1
      ? "Product Selection"
      : "Order Details";

  const headerSubtitle = isEditMode
    ? "Modify order details and quantities"
    : step === 1
      ? sourceQuote
        ? `Quote #${sourceQuote?.quoteNumber}`
        : "Select products to include"
      : "Review and Finalize";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/60 backdrop-blur-sm p-4">
      <div className="flex h-full max-h-[95vh] w-full max-w-6xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden border border-gray-200">
        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-lg transition-all ${
                isEditMode
                  ? "bg-amber-500 shadow-amber-200"
                  : step === 1
                    ? "bg-indigo-600 shadow-indigo-200"
                    : "bg-green-600 shadow-green-200"
              }`}
            >
              {isEditMode ? (
                <FaEdit size={18} />
              ) : step === 1 ? (
                <FaBoxOpen size={18} />
              ) : (
                <FaShoppingCart size={18} />
              )}
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 leading-none">
                {headerTitle}
              </h2>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
                {headerSubtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <StepIndicator step={step} isEditMode={isEditMode} />
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-red-500 transition-colors bg-gray-50 hover:bg-red-50 rounded-lg"
            >
              <FaTimes size={18} />
            </button>
          </div>
        </div>

        {/* BODY */}
        <div className="flex-grow overflow-hidden flex flex-col bg-gray-50/30">
          {!isEditMode &&
          step === 1 &&
          (isFetchingBase || isLoadingProducts || isConfigLoading) ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Loader2 size={32} className="text-indigo-500 animate-spin" />
                <p className="text-sm text-gray-500 font-medium">
                  {isConfigLoading
                    ? "Loading price config..."
                    : "Loading details..."}
                </p>
              </div>
            </div>
          ) : (
            <div
              className={`flex-1 overflow-hidden ${
                !isEditMode && step === 1 && !sourceQuote
                  ? "flex flex-col"
                  : "overflow-y-auto"
              } px-6 py-6`}
            >
              {/* ── STEP 1 ─────────────────────────────────────────────── */}
              {!isEditMode &&
                step === 1 &&
                (sourceQuote && quoteDetails ? (
                  <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-100">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 w-12 text-center">
                            <input
                              type="checkbox"
                              onChange={() => {
                                const allIds = new Set(
                                  quoteDetails.quotationProducts.map(
                                    (p) => p.id,
                                  ),
                                );
                                setSelectedProductIds(
                                  selectedProductIds.size === allIds.size
                                    ? new Set()
                                    : allIds,
                                );
                              }}
                              checked={
                                selectedProductIds.size ===
                                quoteDetails.quotationProducts.length
                              }
                              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                          </th>
                          <th className="px-6 py-3 text-left text-[10px] font-black uppercase text-gray-400">
                            Product
                          </th>
                          <th className="px-6 py-3 text-center text-[10px] font-black uppercase text-gray-400">
                            Qty
                          </th>
                          <th className="px-6 py-3 text-right text-[10px] font-black uppercase text-gray-400">
                            Subtotal
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {quoteDetails.quotationProducts.map((item) => {
                          const isSelected = selectedProductIds.has(item.id);
                          return (
                            <tr
                              key={item.id}
                              className={`hover:bg-gray-50 transition-colors cursor-pointer ${isSelected ? "bg-indigo-50/30" : ""}`}
                              onClick={() => {
                                const newSet = new Set(selectedProductIds);
                                newSet.has(item.id)
                                  ? newSet.delete(item.id)
                                  : newSet.add(item.id);
                                setSelectedProductIds(newSet);
                              }}
                            >
                              <td className="px-6 py-4 text-center">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  readOnly
                                  className="h-4 w-4 rounded text-indigo-600"
                                />
                              </td>
                              <td className="px-6 py-4">
                                <p className="text-sm font-bold text-gray-800">
                                  {item.productName}
                                </p>
                                <p className="text-[10px] font-medium text-gray-400">
                                  {item.itemCode || "N/A"}
                                </p>
                              </td>
                              <td className="px-6 py-4 text-center text-sm font-bold text-gray-600">
                                {item.quantity} {item.uom}
                              </td>
                              <td className="px-6 py-4 text-right text-sm font-black text-gray-900">
                                {currencyFormatter.format(item.subtotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  // DIRECT POS MODE
                  <div className="flex flex-col flex-1 overflow-hidden gap-4">
                    {/* --- MODERN CONTROL BAR --- */}
                    <div className="flex flex-col gap-3 shrink-0">
                      <div className="flex flex-col lg:flex-row gap-3">
                        {/* Search & Filters */}
                        <div className="flex gap-2 flex-1">
                          <div className="relative flex-1 group">
                            <Search
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 transition-colors"
                              size={16}
                            />
                            <input
                              type="text"
                              className="w-full pl-10 pr-4 py-2.5 text-sm font-medium border border-gray-200 rounded-xl bg-white placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 hover:border-gray-300 transition-all shadow-sm"
                              placeholder="Search products by name, code, or barcode..."
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              disabled={
                                !selectedLocationId || isLoadingProducts
                              }
                            />
                          </div>

                          <button
                            onClick={() => setIsAdvancedSearchOpen(true)}
                            disabled={
                              !selectedLocationId ||
                              isLoadingProducts ||
                              pricelists.length === 0
                            }
                            className="relative flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border border-gray-200 rounded-xl bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300 focus:outline-none focus:ring-4 focus:ring-gray-200 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed group"
                          >
                            <SlidersHorizontal
                              size={16}
                              className="text-gray-400 group-hover:text-indigo-500 transition-colors"
                            />
                            <span className="hidden sm:inline">Filters</span>
                            {advancedFilters &&
                              Object.values(advancedFilters).some(
                                (v) => Array.isArray(v) && v.length > 0,
                              ) && (
                                <span className="absolute -top-1.5 -right-1.5 h-4 w-4 bg-indigo-600 text-white rounded-full flex items-center justify-center text-[10px] font-bold shadow-sm ring-2 ring-white">
                                  {Object.values(advancedFilters).flat().length}
                                </span>
                              )}
                          </button>
                        </div>

                        {/* Location & Price Type Selectors */}
                        <div className="flex flex-col sm:flex-row gap-3 lg:w-auto w-full">
                          <div className="relative w-full sm:w-64 group">
                            <MapPin
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-indigo-500 transition-colors z-10"
                              size={16}
                            />
                            <select
                              className={`w-full pl-10 pr-10 py-2.5 text-sm font-semibold rounded-xl focus:outline-none focus:ring-4 shadow-sm appearance-none transition-all cursor-pointer border ${
                                !selectedLocationId
                                  ? "border-amber-300 text-amber-800 bg-amber-50 focus:ring-amber-500/20 focus:border-amber-500"
                                  : "border-gray-200 text-gray-800 bg-white focus:ring-indigo-500/10 focus:border-indigo-500 hover:border-gray-300"
                              }`}
                              value={selectedLocationId}
                              onChange={handleLocationChange}
                            >
                              <option value="" disabled>
                                Select Location...
                              </option>
                              {locations.map((loc) => (
                                <option key={loc.id} value={loc.id}>
                                  {loc.locationName}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              size={14}
                              className={`absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${!selectedLocationId ? "text-amber-500" : "text-gray-400"}`}
                            />
                          </div>

                          <div className="relative w-full sm:w-56 group">
                            <select
                              className={`w-full px-4 pr-10 py-2.5 text-sm font-semibold rounded-xl focus:outline-none focus:ring-4 shadow-sm appearance-none transition-all cursor-pointer border ${
                                !priceType
                                  ? "border-amber-300 text-amber-800 bg-amber-50 focus:ring-amber-500/20 focus:border-amber-500"
                                  : "border-gray-200 text-gray-800 bg-white focus:ring-indigo-500/10 focus:border-indigo-500 hover:border-gray-300"
                              }`}
                              value={priceType}
                              onChange={handlePriceTypeChange}
                              disabled={activePriceTypes.length === 0}
                            >
                              <option value="" disabled>
                                Select Price Type...
                              </option>
                              {activePriceTypes.map((pt) => (
                                <option key={pt.field} value={pt.field}>
                                  {pt.fullLabel}
                                </option>
                              ))}
                            </select>
                            <ChevronDown
                              size={14}
                              className={`absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${!priceType ? "text-amber-500" : "text-gray-400"}`}
                            />
                          </div>
                        </div>
                      </div>

                      {priceTypeConfig.configName && selectedLocationId && (
                        <div className="flex items-center gap-2 text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-lg w-fit">
                          <Settings2 size={13} />
                          <span className="font-bold">
                            Active Config: {priceTypeConfig.configName}
                          </span>
                          <span className="text-indigo-300">|</span>
                          <span className="font-medium text-indigo-500">
                            {activePriceTypes.map((pt) => pt.label).join(", ")}
                          </span>
                        </div>
                      )}
                    </div>
                    {/* --- END OF MODERN CONTROL BAR --- */}

                    {(!selectedLocationId || !priceType) && (
                      <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 shrink-0">
                        <AlertCircle
                          className="text-amber-500 shrink-0"
                          size={16}
                        />
                        <p className="text-sm text-amber-800 font-semibold">
                          {!selectedLocationId && !priceType
                            ? "Please select a location and price type to begin."
                            : !selectedLocationId
                              ? "Please select a location to load products."
                              : "Please select a price type to continue."}
                        </p>
                      </div>
                    )}

                    {selectedLocationId && priceType && (
                      <>
                        <div className="md:hidden space-y-2 overflow-y-auto flex-1 pb-2">
                          {groupedProducts.map((group) => (
                            <ProductRow
                              key={group[0].productId}
                              group={group}
                              selectedItems={selectedItems}
                              onAdd={handleAdd}
                              onRemove={handleRemove}
                              activePriceTypes={activePriceTypes}
                              priceType={priceType}
                              isMobile={true}
                            />
                          ))}
                        </div>
                        <div className="hidden md:block flex-1 overflow-auto rounded-xl border border-gray-200 shadow-sm">
                          <table className="w-full bg-white">
                            <thead className="sticky top-0 z-10">
                              <tr className="bg-gray-50 border-b border-gray-200">
                                <th className="py-2 px-6 text-xs font-black text-gray-400 text-left uppercase">
                                  Product
                                </th>
                                <th className="py-2 px-6 text-xs font-black text-gray-400 text-center uppercase">
                                  Unit
                                </th>
                                <th className="py-2 px-6 text-xs font-black text-gray-400 text-center uppercase">
                                  Type
                                </th>
                                {activePriceTypes.map((pt) => (
                                  <th
                                    key={pt.field}
                                    className={`py-2 px-3 text-xs font-black text-center uppercase ${pt.field === priceType ? pt.activeHeaderClass : "text-gray-400"}`}
                                  >
                                    {pt.label}
                                    {pt.field === priceType && (
                                      <span className="ml-1 text-[9px] normal-case font-normal opacity-70">
                                        ← active
                                      </span>
                                    )}
                                  </th>
                                ))}
                                <th className="py-2 px-6 text-xs font-black text-gray-400 text-center uppercase">
                                  Stock
                                </th>
                                <th className="py-2 px-6 text-xs font-black text-gray-400 text-center uppercase">
                                  Add
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {groupedProducts.map((group) => (
                                <ProductRow
                                  key={group[0].productId}
                                  group={group}
                                  selectedItems={selectedItems}
                                  onAdd={handleAdd}
                                  onRemove={handleRemove}
                                  activePriceTypes={activePriceTypes}
                                  priceType={priceType}
                                  isMobile={false}
                                />
                              ))}
                              {groupedProducts.length === 0 && (
                                <tr>
                                  <td
                                    colSpan={5 + activePriceTypes.length}
                                    className="py-16 text-center text-gray-400 text-sm"
                                  >
                                    No products found.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
                ))}

              {/* ── STEP 2 / EDIT MODE ───────────────────────────────────── */}
              {(step === 2 || isEditMode) && (
                <div className="space-y-6">
                  {isEditMode && (
                    <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                      <FaEdit className="text-amber-500 shrink-0" size={14} />
                      <p className="text-sm text-amber-800 font-semibold">
                        You are editing{" "}
                        <span className="font-black">
                          {soData.salesOrderNumber}
                        </span>
                        . Changes will overwrite the existing order.
                      </p>
                    </div>
                  )}

                  {/* Summary / Fields Card */}
                  <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                      <div className="md:col-span-1 space-y-3 md:border-r border-gray-100 md:pr-6">
                        {sourceQuote ? (
                          <div>
                            <label className={labelClass}>Customer Ref</label>
                            <div className={readOnlyBox}>
                              <FaUser className="text-indigo-500" size={14} />
                              <span className="text-sm font-bold text-gray-800 truncate">
                                {formData.customerName}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label className={labelClass}>Items Count</label>
                            <div className={readOnlyBox}>
                              <Package className="text-indigo-500" size={14} />
                              <span className="text-sm font-bold text-indigo-700">
                                {formData.salesOrderItems.length} Products
                              </span>
                            </div>
                          </div>
                        )}
                        <div>
                          <label className={labelClass}>Stock Location</label>
                          <div className={readOnlyBox}>
                            <FaMapMarkerAlt
                              className="text-slate-400"
                              size={14}
                            />
                            <span className="text-sm font-semibold text-gray-600 truncate">
                              {formData.locationName}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="md:col-span-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          {!sourceQuote && (
                            <div className="sm:col-span-3">
                              <label className={labelClass}>
                                Customer <span className="text-red-500">*</span>
                              </label>
                              <div className="relative">
                                <FaUser
                                  size={12}
                                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                />
                                <select
                                  value={formData.customerId}
                                  onChange={handleCustomerChange}
                                  className={`${inputClass} pl-8 appearance-none`}
                                >
                                  <option value="">— Select Customer —</option>
                                  {customers.map((c) => (
                                    <option key={c.id} value={String(c.id)}>
                                      {c.customerName}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          )}

                          <div>
                            <label className={labelClass}>Order Date</label>
                            <input
                              type="date"
                              value={formData.date}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  date: e.target.value,
                                })
                              }
                              className={inputClass}
                            />
                          </div>

                          <div>
                            <label className={labelClass}>
                              Delivery Date{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="date"
                              value={formData.deliveryDate}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  deliveryDate: e.target.value,
                                })
                              }
                              className={`${inputClass} !border-indigo-300`}
                            />
                          </div>

                          <div>
                            <label className={labelClass}>
                              Manager Approver{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <select
                              value={formData.approverId}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  approverId: e.target.value,
                                })
                              }
                              className={inputClass}
                            >
                              <option value="">Select Approver</option>
                              {approvers.map((a) => (
                                <option key={a.id} value={String(a.id)}>
                                  {a.employeeName !== "N/A"
                                    ? a.employeeName
                                    : a.userName}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-1">
                            <label className={labelClass}>Client PO File</label>
                            {!imagePreview ? (
                              <label className="flex h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-[11px] font-bold text-indigo-600 hover:bg-indigo-50 transition-colors">
                                <FaPaperclip size={11} /> Attach Document
                                <input
                                  type="file"
                                  className="hidden"
                                  onChange={handleFileChange}
                                  accept="image/*"
                                />
                              </label>
                            ) : (
                              <div className="flex h-[38px] items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-3">
                                <button
                                  type="button"
                                  onClick={() => window.open(imagePreview)}
                                  className="flex items-center gap-2 text-[11px] font-bold text-indigo-700 truncate"
                                >
                                  <FaEye size={11} /> View File
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setImagePreview(null);
                                    setFileName("");
                                    setFormData((p) => ({
                                      ...p,
                                      poImage: null,
                                    }));
                                  }}
                                  className="text-red-500"
                                >
                                  <FaTrash size={12} />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="sm:col-span-2">
                            <label className={labelClass}>
                              Shipping Address{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <textarea
                              rows={1}
                              value={formData.shippingAddress}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  shippingAddress: e.target.value,
                                })
                              }
                              placeholder="Destination address..."
                              className={inputClass}
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className={labelClass}>
                              Internal Remarks
                            </label>
                            <textarea
                              rows={1}
                              value={formData.remarks}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  remarks: e.target.value,
                                })
                              }
                              placeholder="Optional notes for fulfillment..."
                              className={inputClass}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ── ORDER ITEMS TABLE ─────────────────────────────────── */}
                  <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                    <table className="min-w-full divide-y divide-gray-100">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-2 text-left text-[10px] font-black uppercase text-gray-400">
                            Product
                          </th>
                          <th className="px-6 py-2 text-center text-[10px] font-black uppercase text-gray-400 w-24">
                            Qty
                          </th>
                          <th className="px-6 py-2 text-right text-[10px] font-black uppercase text-gray-400 w-48">
                            Unit Price
                          </th>
                          <th className="px-4 py-2 text-center text-[10px] font-black uppercase text-gray-400 w-52">
                            <span className="flex items-center justify-center gap-1">
                              <FaPercentage size={9} />
                              Discount
                            </span>
                          </th>
                          <th className="px-6 py-2 text-right text-[10px] font-black uppercase text-gray-400 w-32">
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {formData.salesOrderItems.map((item, index) => {
                          const hasDiscount =
                            (parseFloat(item.discountValue) || 0) > 0;

                          return (
                            <tr
                              key={index}
                              className={`hover:bg-gray-50/50 transition-colors ${hasDiscount ? "bg-rose-50/20" : ""}`}
                            >
                              {/* Product */}
                              <td className="px-6 py-3">
                                <p className="text-sm font-bold text-gray-800">
                                  {item.productName}
                                </p>
                                <p className="text-[10px] font-bold text-indigo-500 uppercase">
                                  {item.priceType} · {item.uom}
                                  {item.hasSerial && (
                                    <span className="ml-2 text-[9px] bg-blue-100 text-blue-600 border border-blue-200 px-1.5 py-0.5 rounded font-black">
                                      SERIALIZED
                                    </span>
                                  )}
                                </p>
                              </td>

                              {/* Qty */}
                              <td className="px-6 py-3">
                                <input
                                  type="number"
                                  min="1"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    handleLineItemChange(
                                      index,
                                      "quantity",
                                      e.target.value,
                                    )
                                  }
                                  className="w-full rounded-md border border-gray-300 bg-white py-1.5 text-center text-sm font-bold focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all hover:border-gray-400"
                                />
                              </td>

                              {/* --- EDITABLE UNIT PRICE --- */}
                              <td className="px-6 py-3">
                                <div className="relative flex items-center group">
                                  <span className="absolute left-3 text-[10px] font-black text-gray-400 group-focus-within:text-indigo-500 pointer-events-none transition-colors">
                                    ₱
                                  </span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.unitPrice}
                                    onChange={(e) =>
                                      handleLineItemChange(
                                        index,
                                        "unitPrice",
                                        e.target.value,
                                      )
                                    }
                                    className="w-full rounded-lg border border-gray-200 bg-white pl-7 pr-3 py-1.5 text-right text-sm font-bold text-gray-700 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition-all hover:border-gray-300"
                                  />
                                </div>
                              </td>
                              {/* --- END OF EDITABLE UNIT PRICE --- */}

                              {/* Discount Cell */}
                              <td className="px-4 py-3">
                                <DiscountCell
                                  item={item}
                                  index={index}
                                  onLineItemChange={handleLineItemChange}
                                />
                              </td>

                              {/* Line Total */}
                              <td className="px-6 py-3 text-right">
                                <div className="flex flex-col items-end">
                                  {hasDiscount && (
                                    <span className="text-[9px] text-gray-400 line-through font-medium">
                                      {fmt(
                                        (parseFloat(item.quantity) || 0) *
                                          (parseFloat(item.unitPrice) || 0),
                                      )}
                                    </span>
                                  )}
                                  <span
                                    className={`text-sm font-bold ${hasDiscount ? "text-rose-700" : "text-gray-900"}`}
                                  >
                                    {fmt(item.lineTotal)}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <OrderFinancialSummary
                    subtotal={rawSubtotal}
                    shippingCost={formData.shippingCost}
                    hasVat={formData.hasVat}
                    hasEwt={formData.hasEwt}
                    vatAmount={formData.vatAmount}
                    ewtAmount={formData.ewtAmount}
                    vatableAmount={formData.vatableAmount}
                    totalAmount={formData.totalAmount}
                    onUpdate={handleFinancialUpdate}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="flex items-center justify-between border-t border-gray-100 bg-white px-6 py-4">
          {isEditMode ? (
            <>
              <button
                onClick={onClose}
                className="text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors px-4 py-2"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isLoading}
                className="flex items-center gap-2 rounded-xl bg-amber-500 px-8 py-3 text-sm font-black text-white shadow-lg shadow-amber-100 hover:bg-amber-600 transition-all active:scale-95 disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <FaSave size={13} />
                )}
                Save Changes
              </button>
            </>
          ) : step === 1 ? (
            <>
              <button
                onClick={onClose}
                className="text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors px-4 py-2"
              >
                Cancel
              </button>
              <button
                onClick={handleProceedToForm}
                disabled={
                  (sourceQuote && selectedProductIds.size === 0) ||
                  (!sourceQuote &&
                    (selectedItems.length === 0 ||
                      !selectedLocationId ||
                      !priceType))
                }
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-8 py-3 text-sm font-black text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next Step
                {!sourceQuote && totalSelectedQty > 0 && (
                  <span className="inline-flex items-center justify-center bg-white text-indigo-600 text-xs font-black rounded-full min-w-[22px] h-[22px] px-1.5 shadow-sm">
                    {totalSelectedQty}
                  </span>
                )}
                {sourceQuote && selectedProductIds.size > 0 && (
                  <span className="inline-flex items-center justify-center bg-white text-indigo-600 text-xs font-black rounded-full min-w-[22px] h-[22px] px-1.5 shadow-sm">
                    {selectedProductIds.size}
                  </span>
                )}
                <FaArrowRight size={12} />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setStep(1)}
                className="text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors px-4 py-2"
              >
                ← Back to Selection
              </button>
              <button
                onClick={handleSave}
                disabled={isLoading}
                className="flex items-center gap-2 rounded-xl bg-green-600 px-8 py-3 text-sm font-black text-white shadow-lg shadow-green-100 hover:bg-green-700 transition-all active:scale-95 disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <FaSave size={13} />
                )}
                Create Order
              </button>
            </>
          )}
        </div>
      </div>
      <AddSalesOrderAdvancedSearch
        isOpen={isAdvancedSearchOpen}
        onClose={() => setIsAdvancedSearchOpen(false)}
        products={pricelists}
        activePriceType={priceType}
        appliedFilters={advancedFilters}
        onApplyFilters={setAdvancedFilters}
      />
    </div>
  );
};

export default AddSalesOrder;
