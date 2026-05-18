import React, { useState, useEffect, useMemo, useCallback } from "react";
import { toast, ToastContainer } from "react-toastify";
import axios from "axios";
import { useSelector } from "react-redux";
import { selectUserID } from "../../../redux/IchthusSlice";
import { FaSave } from "react-icons/fa";
import {
  Search,
  Loader2,
  Layers,
  Calculator,
  FlaskConical,
  Scale,
  PackageCheck,
  Tag,
  ArrowLeft,
  TriangleAlert,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { domain } from "../../../security";

// ─── STYLE CONSTANTS ──────────────────────────────────────────────────────────
const labelClass =
  "mb-1 ml-0.5 block text-[10px] font-black uppercase tracking-widest text-gray-500";

const getColorClasses = (color) => {
  const map = {
    blue: {
      text: "text-blue-500",
      border: "border-blue-200",
      ring: "focus:ring-blue-200 focus:border-blue-400",
      bar: "bg-blue-400",
    },
    amber: {
      text: "text-amber-500",
      border: "border-amber-200",
      ring: "focus:ring-amber-200 focus:border-amber-400",
      bar: "bg-amber-400",
    },
    slate: {
      text: "text-slate-500",
      border: "border-slate-200",
      ring: "focus:ring-slate-200 focus:border-slate-400",
      bar: "bg-slate-400",
    },
    emerald: {
      text: "text-emerald-500",
      border: "border-emerald-200",
      ring: "focus:ring-emerald-200 focus:border-emerald-400",
      bar: "bg-emerald-400",
    },
    violet: {
      text: "text-violet-500",
      border: "border-violet-200",
      ring: "focus:ring-violet-200 focus:border-violet-400",
      bar: "bg-violet-400",
    },
    rose: {
      text: "text-rose-500",
      border: "border-rose-200",
      ring: "focus:ring-rose-200 focus:border-rose-400",
      bar: "bg-rose-400",
    },
    yellow: {
      text: "text-yellow-500",
      border: "border-yellow-200",
      ring: "focus:ring-yellow-200 focus:border-yellow-400",
      bar: "bg-yellow-400",
    },
    orange: {
      text: "text-orange-500",
      border: "border-orange-200",
      ring: "focus:ring-orange-200 focus:border-orange-400",
      bar: "bg-orange-400",
    },
    cyan: {
      text: "text-cyan-500",
      border: "border-cyan-200",
      ring: "focus:ring-cyan-200 focus:border-cyan-400",
      bar: "bg-cyan-400",
    },
  };
  return map[color] || map.slate;
};

const fmt = (val) =>
  new Intl.NumberFormat("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val ?? 0);

// ─── HELPER COMPONENTS ────────────────────────────────────────────────────────
const WeightBar = ({ label, value, total, barColor }) => {
  const pct = total > 0 ? Math.min(100, (value / total) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[10px] font-bold text-gray-500 uppercase tracking-wide">
        <span>{label}</span>
        <span>{pct.toFixed(1)}%</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
const ActualMeasurements = ({ onClose }) => {
  const currentUserId = useSelector(selectUserID);
  const [searchPR, setSearchPR] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Data States
  const [production, setProduction] = useState(null);
  const [selectedDoItem, setSelectedDoItem] = useState(null);
  const [bomData, setBomData] = useState(null);
  const [targetMultiplier, setTargetMultiplier] = useState(1);
  const [hasExistingMeasurements, setHasExistingMeasurements] = useState(false);

  // Form / Dynamic Entry States
  const [taggingGroups, setTaggingGroups] = useState([]);
  const [entries, setEntries] = useState({});
  const [remarks, setRemarks] = useState("");
  const [isBreakdownExpanded, setIsBreakdownExpanded] = useState(false);
  // ─── INITIAL FETCH (Metadata) ─────────────────────────────────────────────
  useEffect(() => {
    const fetchTaggingGroups = async () => {
      try {
        const res = await axios.get(`${domain}/api/ProductionTaggings/grouped`);
        setTaggingGroups(res.data || []);
      } catch {
        toast.error("Failed to load tagging groups.");
      }
    };
    fetchTaggingGroups();
  }, []);

  // ─── CLEAR FORM HELPER ──────────────────────────────────────────────────
  const resetForm = () => {
    setSearchPR("");
    setProduction(null);
    setSelectedDoItem(null);
    setBomData(null);
    setEntries({});
    setRemarks("");
    setTargetMultiplier(1);
    setHasExistingMeasurements(false);
  };

  // ─── SEARCH LOGIC ─────────────────────────────────────────────────────────
  const handleSearch = useCallback(async () => {
    if (!searchPR.trim()) {
      return toast.warning(
        "Please enter a Production Number (e.g., PR-00000000001)",
      );
    }

    setIsSearching(true);
    setProduction(null);
    setSelectedDoItem(null);
    setBomData(null);
    setEntries({});
    setHasExistingMeasurements(false);
    setRemarks("");

    try {
      const prodRes = await axios.get(`${domain}/api/Productions`);
      const foundProd = (prodRes.data || []).find(
        (p) =>
          p.productionNumber?.toLowerCase() === searchPR.toLowerCase().trim(),
      );

      if (!foundProd) {
        toast.error("Production Record not found.");
        setIsSearching(false);
        return;
      }

      const doRes = await axios.get(`${domain}/api/DeliveryOrders`);
      const foundDO = (doRes.data || []).find(
        (d) => d.id === foundProd.deliveryOrderId,
      );
      const foundItem = foundDO?.deliveryOrderItems?.find(
        (i) => i.id === foundProd.deliveryOrderItemId,
      );

      if (!foundItem) {
        toast.error("Linked Delivery Order Item not found.");
        setIsSearching(false);
        return;
      }

      const bomRes = await axios.get(
        `${domain}/api/ProductBom/active?bomProductId=${foundItem.productId}`,
      );

      setProduction(foundProd);
      setSelectedDoItem(foundItem);
      setBomData(bomRes.data);
      setTargetMultiplier(
        foundItem.quantityDelivered ?? foundItem.quantity ?? 1,
      );

      setHasExistingMeasurements(foundProd.hasActualMeasurements === true);

      try {
        const existingMeasRes = await axios.get(
          `${domain}/api/ActualMeasurements/by-production/${foundProd.id}`,
        );
        if (existingMeasRes.data) {
          const prefilled = {};
          if (existingMeasRes.data.entries) {
            existingMeasRes.data.entries.forEach((e) => {
              if (prefilled[e.productionTaggingId]) {
                prefilled[e.productionTaggingId] =
                  parseFloat(prefilled[e.productionTaggingId]) +
                  parseFloat(e.quantity);
              } else {
                prefilled[e.productionTaggingId] = parseFloat(e.quantity);
              }
            });
          }
          setEntries(Object.keys(prefilled).length > 0 ? prefilled : {});
          setRemarks(existingMeasRes.data.remarks || "");
        }
      } catch {
        // No existing measurements — fine
      }

      toast.success("Production data loaded.");
    } catch (error) {
      toast.error("Error fetching production details.");
      console.error(error);
    } finally {
      setIsSearching(false);
    }
  }, [searchPR]);

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  // ─── TOTAL ACTUAL WEIGHT ──────────────────────────────────────────────────
  const totalActualWeight = useMemo(() => {
    let total = 0;
    taggingGroups.forEach((group) =>
      group.tags.forEach((tag) => {
        if (
          tag.unit?.toLowerCase() === "kg" ||
          tag.unit?.toLowerCase() === "g"
        ) {
          total += parseFloat(entries[tag.id] || 0);
        }
      }),
    );
    return total;
  }, [entries, taggingGroups]);

  const handleEntryChange = (tagId, value) => {
    if (value !== "" && (isNaN(value) || parseFloat(value) < 0)) return;
    setEntries((prev) => ({
      ...prev,
      [tagId]: value === "" ? "" : parseFloat(value),
    }));
  };

  // ─── SAVE LOGIC ────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (totalActualWeight <= 0) {
      return toast.warning("Please enter at least one measurement.");
    }

    const formattedEntries = [];
    for (const group of taggingGroups) {
      for (const tag of group.tags) {
        const qty = parseFloat(entries[tag.id] || 0);
        if (qty <= 0) continue;

        const firstLinked = tag.linkedProducts?.[0];

        formattedEntries.push({
          productionTaggingId: tag.id,
          productId: firstLinked?.productId || null,
          uomId: firstLinked?.uomId || null,
          quantity: qty,
        });
      }
    }

    if (formattedEntries.length === 0) {
      return toast.error("Please enter at least one material quantity.");
    }

    setIsSaving(true);

    const payload = {
      userID: currentUserId,
      productionId: production.id,
      totalActualWeight: totalActualWeight,
      remarks: remarks,
      entries: formattedEntries,
    };

    try {
      await axios.post(`${domain}/api/ActualMeasurements`, payload);
      toast.success("Actual measurements saved successfully!");

      // ✨ NEW LOGIC: If embedded in a modal with an onClose, close it.
      // Otherwise, completely reset the page so it's fresh for the next entry.
      if (onClose) {
        onClose();
      } else {
        resetForm();
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to save measurements.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  // ─── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div className="w-full flex flex-col bg-transparent pb-8">
      <ToastContainer position="top-right" autoClose={3000} />

      <div className="w-full mx-auto flex flex-col flex-grow rounded-2xl bg-white shadow-sm border border-gray-200 overflow-hidden">
        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-gray-100 bg-white px-6 py-5 shrink-0">
          <div className="flex items-center gap-4">
            {onClose && (
              <button
                onClick={onClose}
                className="p-2 mr-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors border border-transparent hover:border-indigo-100"
                title="Go Back"
              >
                <ArrowLeft size={20} />
              </button>
            )}
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
              <Scale size={22} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 leading-none">
                Actual Measurements
              </h2>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1.5">
                Record Final Weigh-In Data
              </p>
            </div>
          </div>
        </div>

        {/* SEARCH BAR STRIP */}
        <div className="bg-slate-50 border-b border-slate-100 p-5 shrink-0 flex justify-center">
          <div className="w-full max-w-2xl relative flex items-center">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-400"
              size={18}
            />
            <input
              type="text"
              placeholder="Scan or type Production Number (e.g., PR-00000000001)"
              value={searchPR}
              onChange={(e) => setSearchPR(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full pl-12 pr-32 py-3.5 bg-white border border-indigo-200 rounded-xl shadow-sm text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 uppercase placeholder:normal-case placeholder:font-medium transition-all"
              autoFocus
            />
            <button
              onClick={handleSearch}
              disabled={isSearching}
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-xs font-bold transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {isSearching ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                "Search"
              )}
            </button>
          </div>
        </div>

        {/* BODY */}
        <div className="flex-grow overflow-y-auto bg-gray-50/50 p-6">
          {!production ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4 py-20 opacity-60">
              <FlaskConical size={64} className="text-indigo-300 mb-2" />
              <p className="text-base font-semibold">
                Search for a Production Number to view its BOM and input actual
                measurements.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 h-full items-start">
              {/* LEFT COLUMN: Target Ingredients (BOM) */}
              <div className="flex flex-col max-h-full rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden sticky top-0">
                <div className="p-4 border-b border-gray-100 bg-indigo-50/50 flex items-center gap-2">
                  <Layers size={16} className="text-indigo-500" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-indigo-800">
                    Target Ingredients (BOM Multiplier)
                  </h3>
                </div>

                <div className="p-4 flex-grow overflow-y-auto space-y-4 bg-white">
                  <div className="flex items-center justify-between p-4 bg-indigo-600 rounded-xl text-white shadow-md shadow-indigo-200">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-white/20 rounded-lg backdrop-blur-sm">
                        <PackageCheck size={18} className="text-white" />
                      </div>
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mb-0.5">
                          Target Product
                        </p>
                        <p className="text-base font-bold leading-tight">
                          {selectedDoItem?.productName || "Unknown"}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-3xl font-black leading-none">
                        {targetMultiplier}
                      </p>
                      <p className="text-[10px] font-black uppercase tracking-widest text-indigo-200 mt-0.5">
                        Orders to Produce
                      </p>
                    </div>
                  </div>

                  <div className="border border-indigo-100 rounded-xl overflow-hidden shadow-sm">
                    <div className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-3 px-4 py-2.5 bg-indigo-50/50 border-b border-indigo-100 text-[10px] font-black text-indigo-500 uppercase tracking-wider">
                      <div>Ingredient</div>
                      <div className="w-[60px] text-right">Base</div>
                      <div className="w-[50px] text-center">Multi</div>
                      <div className="w-[10px]"></div>
                      <div className="w-[85px] text-right">Target</div>
                    </div>
                    <div className="divide-y divide-gray-50">
                      {bomData?.components?.map((comp) => {
                        const targetQty = comp.quantity * targetMultiplier;
                        return (
                          <div
                            key={comp.id}
                            className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                          >
                            <div className="flex flex-col overflow-hidden">
                              <span className="text-sm font-bold text-gray-800 truncate">
                                {comp.componentProductName}
                              </span>
                              <span className="text-[9px] font-bold text-gray-400 tracking-wider uppercase mt-0.5">
                                {comp.componentItemCode || "N/A"}
                              </span>
                            </div>
                            <div className="w-[60px] text-right">
                              <p className="text-xs font-semibold text-gray-500">
                                {fmt(comp.quantity)}
                              </p>
                            </div>
                            <div className="w-[50px] text-center">
                              <span className="text-[10px] font-black text-indigo-300">
                                × {targetMultiplier}
                              </span>
                            </div>
                            <div className="w-[10px] text-center">
                              <span className="text-xs font-black text-gray-300">
                                =
                              </span>
                            </div>
                            <div className="w-[85px] text-right">
                              <p className="text-sm font-black text-indigo-600">
                                {fmt(targetQty)}
                              </p>
                              <p className="text-[9px] text-indigo-400 font-bold uppercase">
                                {comp.uomName || "Units"}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: Simple Data Entry — No Stock Checks */}
              <div
                className={`space-y-5 transition-opacity duration-300 ${!selectedDoItem ? "opacity-40 pointer-events-none grayscale-[50%]" : "opacity-100"}`}
              >
                {/* WARNING BANNER IF ALREADY FILLED */}
                {hasExistingMeasurements && (
                  <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                    <TriangleAlert
                      size={20}
                      className="text-amber-500 shrink-0 mt-0.5"
                    />
                    <div>
                      <h4 className="text-sm font-bold text-amber-800">
                        Measurements Already Saved
                      </h4>
                      <p className="text-xs text-amber-700 mt-1">
                        This production already has recorded measurements.
                        Saving again will replace the previous data.
                      </p>
                    </div>
                  </div>
                )}

                {/* Simple Tagging Groups — Pure Data Entry */}
                {taggingGroups.map((group) => (
                  <div
                    key={group.groupName}
                    className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm space-y-4"
                  >
                    <h3 className="text-xs font-black uppercase tracking-widest text-gray-800 flex items-center gap-2">
                      <Layers size={14} className="text-indigo-400" />{" "}
                      {group.groupName}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {group.tags.map((tag) => {
                        const val = entries[tag.id] ?? "";
                        const c = getColorClasses(tag.color);

                        return (
                          <div key={tag.id} className="space-y-1.5">
                            <label className={labelClass}>{tag.tagName}</label>
                            <div className="relative group">
                              <Tag
                                size={15}
                                className={`absolute left-3 top-1/2 -translate-y-1/2 ${c.text}`}
                              />
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={val}
                                onChange={(e) =>
                                  handleEntryChange(tag.id, e.target.value)
                                }
                                placeholder="0.00"
                                className={`block w-full rounded-xl pl-9 pr-10 py-2.5 text-sm font-bold text-gray-900 outline-none transition-all bg-gray-50 focus:bg-white border ${c.border} ${c.ring}`}
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-gray-400 uppercase">
                                {tag.unit}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Mix Composition Breakdown */}
                {totalActualWeight > 0 && (
                  <div className="bg-gray-50 rounded-xl border border-gray-100 overflow-hidden transition-all">
                    <button
                      onClick={() =>
                        setIsBreakdownExpanded(!isBreakdownExpanded)
                      }
                      className="w-full flex items-center justify-between p-5 hover:bg-gray-200/50 transition-colors focus:outline-none"
                    >
                      <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                        Mix Composition Breakdown
                      </p>
                      {isBreakdownExpanded ? (
                        <ChevronUp size={16} className="text-gray-400" />
                      ) : (
                        <ChevronDown size={16} className="text-gray-400" />
                      )}
                    </button>

                    {isBreakdownExpanded && (
                      <div className="px-5 pb-5 pt-1 space-y-3 border-t border-gray-100/50">
                        {taggingGroups
                          .flatMap((g) => g.tags)
                          .filter((t) => (parseFloat(entries[t.id]) || 0) > 0)
                          .map((tag) => (
                            <WeightBar
                              key={tag.id}
                              label={tag.tagName}
                              value={parseFloat(entries[tag.id]) || 0}
                              total={totalActualWeight}
                              barColor={getColorClasses(tag.color).bar}
                            />
                          ))}
                      </div>
                    )}
                  </div>
                )}
                {/* Total Actual Weight */}
                <div
                  className={`rounded-xl border-2 p-5 shadow-sm transition-all duration-500 ${totalActualWeight > 0 ? "border-emerald-300 bg-emerald-50 scale-[1.01]" : "border-gray-200 bg-white"}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-3 rounded-xl transition-colors ${totalActualWeight > 0 ? "bg-emerald-100" : "bg-gray-100"}`}
                      >
                        <Calculator
                          size={20}
                          className={
                            totalActualWeight > 0
                              ? "text-emerald-600"
                              : "text-gray-400"
                          }
                        />
                      </div>
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                          Total Actual Weight
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          Sum of all weight-based entries
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p
                        className={`text-3xl font-black tabular-nums transition-all ${totalActualWeight > 0 ? "text-emerald-700" : "text-gray-300"}`}
                      >
                        {fmt(totalActualWeight)}
                      </p>
                      <p
                        className={`text-xs font-bold ${totalActualWeight > 0 ? "text-emerald-500" : "text-gray-300"}`}
                      >
                        kilograms
                      </p>
                    </div>
                  </div>
                </div>

                {/* Remarks */}
                <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                  <label className={labelClass}>Remarks / Notes</label>
                  <textarea
                    rows={3}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-900 transition-all focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 outline-none"
                    placeholder="Optional notes about this measurement..."
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="flex items-center justify-end gap-3 border-t border-gray-100 bg-white px-6 py-4 shrink-0">
          {onClose && (
            <button
              onClick={onClose}
              className="text-sm font-bold text-gray-400 hover:text-gray-600 transition-colors px-4 py-2"
            >
              Cancel
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={isSaving || !production}
            className="flex items-center gap-2 rounded-xl px-10 py-3.5 text-sm font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <FaSave size={16} />
            )}
            {isSaving
              ? "Saving..."
              : hasExistingMeasurements
                ? "Overwrite Measurements"
                : "Save Measurements"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ActualMeasurements;
