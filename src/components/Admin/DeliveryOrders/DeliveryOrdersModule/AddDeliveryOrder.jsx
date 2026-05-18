import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import {
  FaTimes,
  FaTruck,
  FaInfoCircle,
  FaCheckCircle,
  FaTrash,
  FaCheckDouble,
  FaQrcode,
  FaExclamationTriangle,
  FaWarehouse,
} from "react-icons/fa";

import { domain } from "../../../../security";
import { selectUserID, selectFullName } from "../../../../redux/IchthusSlice";
import SearchableDropdown from "../../../../UI/common/SearchableDropdown";
import SelectedSerialModal from "../../POS/PosModule/SelectedSerialModal";

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────
const formatCurrency = (val) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    val || 0,
  );

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────
const AddDeliveryOrder = ({ onClose, onSuccess }) => {
  const currentUserId = useSelector(selectUserID);
  const currentUserName = useSelector(selectFullName);

  // ── Form state ──
  const [formData, setFormData] = useState({
    deliveryDate: new Date().toISOString().slice(0, 16),
    salesOrderId: "",
    notes: "",
    preparedBy: "",
    deliveryLines: [],
  });

  const [approvedSOs, setApprovedSOs] = useState([]);
  const [selectedSO, setSelectedSO] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // ── Modal State ──
  const [activeSerialProduct, setActiveSerialProduct] = useState(null);

  const inputStyles =
    "block w-full p-2.5 border border-gray-300 rounded-lg shadow-sm focus:ring-indigo-500 focus:border-indigo-500 text-sm bg-white";
  const labelStyles = "block text-sm font-semibold text-gray-700 mb-1";

  // ── Auto-fill preparedBy ──
  useEffect(() => {
    if (currentUserName)
      setFormData((prev) => ({ ...prev, preparedBy: currentUserName }));
  }, [currentUserName]);

  // ── Fetch approved SOs ──
  useEffect(() => {
    const fetchSOs = async () => {
      setIsLoading(true);
      try {
        const res = await axios.get(`${domain}/api/SalesOrders`);
        const approved = (res.data || []).filter(
          (so) => so.status?.toLowerCase() === "approved",
        );
        setApprovedSOs(approved);
      } catch {
        toast.error("Failed to load Sales Orders.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchSOs();
  }, []);

  // ── When an SO is selected, load per-line delivery progress + stock ──
  useEffect(() => {
    if (!formData.salesOrderId || approvedSOs.length === 0) {
      setSelectedSO(null);
      setFormData((prev) => ({ ...prev, deliveryLines: [] }));
      return;
    }

    const targetId = parseInt(formData.salesOrderId);
    const so = approvedSOs.find((s) => s.id === targetId);
    if (!so) return;

    const loadProgress = async () => {
      setIsLoading(true);
      try {
        const res = await axios.get(
          `${domain}/api/DeliveryOrders/bySo/${targetId}`,
        );
        const lineProgress = res.data?.lineProgress || [];

        const lines = lineProgress.map((lp) => ({
          salesOrderLineItemId: lp.id,
          productId: lp.productId,
          productName: lp.productName,
          productCode: lp.productCode,
          hasSerial: lp.hasSerial,
          unitPrice: lp.unitPrice || 0,
          orderedQuantity: lp.orderedQuantity,
          deliveredQuantity: lp.deliveredQuantity || 0,
          remainingQuantity:
            lp.remainingQuantity > 0 ? lp.remainingQuantity : 0,
          // ── NEW: stock fields from backend ──────────────────────────
          availableStock: lp.availableStock ?? 0, // physical units in warehouse
          canDeliver: lp.canDeliver ?? 0, // Min(remaining, stock) — the real cap
          // ────────────────────────────────────────────────────────────
          quantityToDeliver: lp.canDeliver > 0 ? lp.canDeliver : 0,
          serialNumbers: [],
        }));

        setSelectedSO(so);
        setFormData((prev) => ({ ...prev, deliveryLines: lines }));
      } catch {
        toast.error("Failed to fetch order progress data.");
        setFormData((prev) => ({ ...prev, deliveryLines: [] }));
      } finally {
        setIsLoading(false);
      }
    };

    loadProgress();
  }, [formData.salesOrderId, approvedSOs]);

  // ── Handlers ──
  const handleHeaderChange = (e) => {
    setFormData({ ...formData, [e.target.id]: e.target.value });
  };

  const handleSOSelect = (value) => {
    const cleanValue =
      typeof value === "object" && value !== null
        ? value.value || value.id
        : value;
    setFormData({ ...formData, salesOrderId: cleanValue });
  };

  const handleQuantityChange = (index, value) => {
    const lines = [...formData.deliveryLines];
    const line = lines[index];

    // ── Cap is now canDeliver (stock-aware), not just remainingQuantity ──
    const max = line.canDeliver;
    let newQty = parseFloat(value) || 0;

    if (newQty < 0) newQty = 0;
    if (newQty > max) {
      // Differentiate the warning: stock bottleneck vs SO bottleneck
      if (line.availableStock < line.remainingQuantity) {
        toast.warn(
          `Only ${line.availableStock} unit(s) available in stock for ${line.productName}.`,
        );
      } else {
        toast.warn(`Cannot deliver more than ${max} for ${line.productName}.`);
      }
      newQty = max;
    }

    lines[index] = {
      ...line,
      quantityToDeliver: newQty,
      serialNumbers: [],
    };
    setFormData({ ...formData, deliveryLines: lines });
  };

  const handleRevertLine = (index) => {
    const lines = [...formData.deliveryLines];
    lines[index] = { ...lines[index], quantityToDeliver: 0, serialNumbers: [] };
    setFormData({ ...formData, deliveryLines: lines });
  };

  // ── "Deliver All" now fills up to canDeliver (stock-aware max) ──
  const handleSetMaxAll = () => {
    const lines = formData.deliveryLines.map((l) => ({
      ...l,
      quantityToDeliver: l.canDeliver,
      serialNumbers: [],
    }));
    setFormData({ ...formData, deliveryLines: lines });
  };

  const handleSaveSerials = (lineIndex, serialIds) => {
    const lines = [...formData.deliveryLines];
    lines[lineIndex].serialNumbers = serialIds;
    setFormData({ ...formData, deliveryLines: lines });
    setActiveSerialProduct(null);
  };

  const handleSubmit = async () => {
    if (!formData.salesOrderId)
      return toast.error("Please select a Sales Order.");

    const validLines = formData.deliveryLines.filter(
      (l) => l.quantityToDeliver > 0,
    );
    if (validLines.length === 0) {
      return toast.warn("Enter a delivery quantity for at least one item.");
    }

    // Guard: prevent submitting more than available stock
    const overStock = validLines.filter(
      (l) => l.quantityToDeliver > l.availableStock,
    );
    if (overStock.length > 0) {
      return toast.error(
        `Insufficient stock for "${overStock[0].productName}". Available: ${overStock[0].availableStock}.`,
      );
    }

    // Validation: serialized items must have correct serial count
    const invalidSerials = validLines.filter(
      (l) => l.hasSerial && l.serialNumbers.length !== l.quantityToDeliver,
    );
    if (invalidSerials.length > 0) {
      return toast.error(
        `Please pick exactly ${invalidSerials[0].quantityToDeliver} serial(s) for ${invalidSerials[0].productName}.`,
      );
    }

    setIsLoading(true);
    try {
      const payload = {
        salesOrderId: parseInt(formData.salesOrderId),
        deliveryDate: new Date(formData.deliveryDate).toISOString(),
        notes: formData.notes,
        items: validLines.map((l) => ({
          salesOrderLineItemId: l.salesOrderLineItemId,
          quantityDelivered: l.quantityToDeliver,
          serialNumberIds: l.hasSerial ? l.serialNumbers : [],
        })),
      };

      const res = await axios.post(`${domain}/api/DeliveryOrders`, payload);
      toast.success(
        res.data?.message || "Delivery Order created successfully!",
      );
      onSuccess?.();
      onClose();
    } catch (error) {
      const msg =
        error.response?.data?.message || "Failed to create Delivery Order.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  // ── Derived values ──
  const soDropdownOptions = useMemo(
    () =>
      approvedSOs.map((so) => ({
        ...so,
        displayLabel: `${so.salesOrderNumber} | ${so.customerName || "N/A"} | ${formatCurrency(so.totalAmount)}`,
      })),
    [approvedSOs],
  );

  const totalUnitsToDeliver = formData.deliveryLines.reduce(
    (sum, l) => sum + (l.quantityToDeliver || 0),
    0,
  );

  const estimatedTotal = formData.deliveryLines.reduce(
    (sum, l) => sum + (l.quantityToDeliver || 0) * (l.unitPrice || 0),
    0,
  );

  // Partial: user is delivering less than what CAN be delivered
  const hasPartialLines = formData.deliveryLines.some(
    (l) => l.quantityToDeliver > 0 && l.quantityToDeliver < l.canDeliver,
  );

  // How many lines are blocked entirely by stock shortage
  const stockShortageCount = formData.deliveryLines.filter(
    (l) => l.remainingQuantity > 0 && l.availableStock === 0,
  ).length;

  // Exclude serials already picked in other rows
  const allExcludedSerials = formData.deliveryLines.flatMap(
    (l) => l.serialNumbers || [],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900 bg-opacity-70 p-4 backdrop-blur-sm">
      {/* SERIAL PICKER MODAL */}
      {activeSerialProduct && (
        <SelectedSerialModal
          product={activeSerialProduct}
          excludedSerialIds={allExcludedSerials}
          onClose={() => setActiveSerialProduct(null)}
          onSave={(productId, selectedSerials) =>
            handleSaveSerials(activeSerialProduct.lineIndex, selectedSerials)
          }
        />
      )}

      <div className="relative flex h-full max-h-[95vh] w-full max-w-6xl flex-col rounded-xl bg-white shadow-2xl overflow-hidden">
        {/* ── HEADER ── */}
        <div className="flex flex-shrink-0 items-center justify-between border-b bg-indigo-50 p-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg text-white">
              <FaTruck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-800">
                New Delivery Order
              </h2>
              <p className="text-sm text-gray-500">
                Deliver full or partial quantities from an Approved Sales Order
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-red-500 transition hover:bg-red-50 rounded-full"
          >
            <FaTimes className="h-6 w-6" />
          </button>
        </div>

        {/* Loading overlay */}
        {isLoading && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-white bg-opacity-60">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
          </div>
        )}

        {/* ── BODY ── */}
        <div className="flex-grow overflow-y-auto p-6 space-y-6 bg-white">
          {/* SECTION 1: Header fields */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div>
              <label className={labelStyles}>Delivery Date *</label>
              <input
                id="deliveryDate"
                type="datetime-local"
                value={formData.deliveryDate}
                onChange={handleHeaderChange}
                className={inputStyles}
              />
            </div>
            <div className="z-10 relative">
              <label className={labelStyles}>Sales Order *</label>
              <SearchableDropdown
                options={soDropdownOptions}
                labelKey="displayLabel"
                valueKey="id"
                placeholder="-- Select Approved SO --"
                value={
                  formData.salesOrderId ? parseInt(formData.salesOrderId) : ""
                }
                onChange={handleSOSelect}
              />
            </div>
            <div>
              <label className={labelStyles}>Prepared By</label>
              <input
                type="text"
                value={formData.preparedBy}
                disabled
                className="bg-gray-100 cursor-not-allowed block w-full p-2.5 border border-gray-300 rounded-lg text-sm text-gray-600"
              />
            </div>
          </div>

          <div>
            <label className={labelStyles}>Notes</label>
            <textarea
              id="notes"
              rows={2}
              className={`${inputStyles} resize-none`}
              placeholder="Optional delivery notes..."
              value={formData.notes}
              onChange={handleHeaderChange}
            />
          </div>

          {/* SECTION 2: SO info banner */}
          {selectedSO && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
              <FaInfoCircle className="text-blue-500 mt-1 shrink-0" />
              <div className="flex-1">
                <h4 className="font-semibold text-blue-900 text-sm">
                  Sales Order Details
                </h4>
                <div className="flex flex-wrap gap-4 mt-1">
                  <p className="text-xs text-blue-700">
                    Customer:{" "}
                    <span className="font-bold">{selectedSO.customerName}</span>
                  </p>
                  {selectedSO.locationName && (
                    <p className="text-xs text-blue-700">
                      Branch:{" "}
                      <span className="font-bold">
                        {selectedSO.locationName}
                      </span>
                    </p>
                  )}
                  <p className="text-xs text-blue-700">
                    SO Total:{" "}
                    <span className="font-bold">
                      {formatCurrency(selectedSO.totalAmount)}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Stock shortage alert banner ── */}
          {stockShortageCount > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2">
              <FaExclamationTriangle className="text-red-500 shrink-0" />
              <p className="text-xs text-red-700 font-medium">
                <span className="font-bold">{stockShortageCount} item(s)</span>{" "}
                have no available stock at{" "}
                <span className="font-bold">
                  {selectedSO?.locationName ?? "this branch"}
                </span>{" "}
                and cannot be delivered now. Stock must arrive first.
              </p>
            </div>
          )}

          {/* SECTION 3: Line items table */}
          {selectedSO && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-gray-700">
                  Delivery Lines ({formData.deliveryLines.length} items)
                </h3>
                <button
                  type="button"
                  onClick={handleSetMaxAll}
                  className="text-xs font-semibold text-indigo-600 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition"
                >
                  Deliver All Available
                </button>
              </div>

              <div className="border rounded-xl overflow-hidden shadow-sm">
                <div className="max-h-[380px] overflow-y-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-100 sticky top-0 z-10">
                      <tr>
                        <th className="px-5 py-3 text-left text-xs font-bold text-gray-600 uppercase w-[28%]">
                          Product
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-gray-600 uppercase w-20">
                          Ordered
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-orange-600 uppercase w-20">
                          Remaining
                        </th>
                        {/* ── NEW column ── */}
                        <th className="px-4 py-3 text-center text-xs font-bold text-emerald-700 uppercase w-24">
                          In Stock
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-indigo-700 uppercase w-28">
                          Deliver Qty
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-bold text-gray-600 uppercase w-44">
                          Serials
                        </th>
                        <th className="px-3 py-3 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {formData.deliveryLines.map((line, index) => {
                        const isFullyDelivered = line.remainingQuantity <= 0;
                        const isOutOfStock =
                          line.remainingQuantity > 0 &&
                          line.availableStock === 0;
                        const isStockBottleneck =
                          line.availableStock < line.remainingQuantity &&
                          line.availableStock > 0;
                        const pickedCount = line.serialNumbers.length;
                        const isFullyPicked =
                          pickedCount === line.quantityToDeliver &&
                          line.quantityToDeliver > 0;

                        return (
                          <tr
                            key={index}
                            className={
                              isFullyDelivered
                                ? "bg-gray-50 opacity-50 pointer-events-none"
                                : isOutOfStock
                                  ? "bg-red-50/40 opacity-70 pointer-events-none"
                                  : line.quantityToDeliver > 0
                                    ? "bg-indigo-50/40"
                                    : "hover:bg-gray-50"
                            }
                          >
                            {/* Product */}
                            <td className="px-5 py-3">
                              <p className="font-semibold text-gray-900 text-sm">
                                {line.productName}
                              </p>
                              {isFullyDelivered && (
                                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1 w-fit mt-1">
                                  <FaCheckDouble size={9} /> Fully Delivered
                                </span>
                              )}
                              {isOutOfStock && (
                                <span className="text-[10px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200 flex items-center gap-1 w-fit mt-1">
                                  <FaExclamationTriangle size={9} /> No Stock
                                </span>
                              )}
                              {isStockBottleneck && (
                                <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 flex items-center gap-1 w-fit mt-1">
                                  <FaWarehouse size={9} /> Low Stock
                                </span>
                              )}
                            </td>

                            {/* Ordered */}
                            <td className="px-4 py-3 text-center">
                              <span className="font-bold text-gray-700 text-sm">
                                {line.orderedQuantity}
                              </span>
                            </td>

                            {/* Remaining */}
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`font-bold text-sm ${
                                  isFullyDelivered
                                    ? "text-gray-400"
                                    : "text-orange-600"
                                }`}
                              >
                                {line.remainingQuantity}
                              </span>
                            </td>

                            {/* ── In Stock (new) ── */}
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex items-center gap-1 font-bold text-sm px-2 py-0.5 rounded-full ${
                                  isOutOfStock
                                    ? "text-red-600 bg-red-100"
                                    : isStockBottleneck
                                      ? "text-amber-700 bg-amber-100"
                                      : "text-emerald-700 bg-emerald-100"
                                }`}
                              >
                                <FaWarehouse size={9} />
                                {line.availableStock}
                              </span>
                            </td>

                            {/* Deliver Qty — capped at canDeliver */}
                            <td className="px-4 py-3 text-center">
                              <input
                                type="number"
                                min="0"
                                max={line.canDeliver}
                                step="1"
                                disabled={isFullyDelivered || isOutOfStock}
                                value={line.quantityToDeliver}
                                onChange={(e) =>
                                  handleQuantityChange(index, e.target.value)
                                }
                                className={`w-20 text-center rounded-lg border py-1.5 font-bold text-sm focus:ring-2 focus:ring-indigo-300 focus:outline-none transition ${
                                  isFullyDelivered || isOutOfStock
                                    ? "bg-gray-200 cursor-not-allowed text-gray-400"
                                    : line.quantityToDeliver > 0
                                      ? "border-indigo-400 text-indigo-700"
                                      : "border-gray-300 text-gray-700"
                                }`}
                              />
                            </td>

                            {/* Serial Picker */}
                            <td className="px-4 py-3 text-center">
                              {line.hasSerial ? (
                                line.quantityToDeliver > 0 ? (
                                  <button
                                    onClick={() =>
                                      setActiveSerialProduct({
                                        lineIndex: index,
                                        productId: line.productId,
                                        productName: line.productName,
                                        locationId: selectedSO.locationId,
                                        quantity: line.quantityToDeliver,
                                        conversionRate: 1,
                                      })
                                    }
                                    className={`flex w-full items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] uppercase font-bold transition-all ${
                                      isFullyPicked
                                        ? "bg-green-100 text-green-700 border border-green-200"
                                        : "bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 shadow-sm"
                                    }`}
                                  >
                                    {isFullyPicked ? (
                                      <>
                                        <FaCheckCircle /> Picked ({pickedCount})
                                      </>
                                    ) : (
                                      <>
                                        <FaQrcode /> Pick ({pickedCount}/
                                        {line.quantityToDeliver})
                                      </>
                                    )}
                                  </button>
                                ) : (
                                  <span className="text-xs text-gray-400 italic">
                                    Set qty first
                                  </span>
                                )
                              ) : (
                                <span className="text-xs text-gray-400 font-medium bg-gray-100 px-2 py-1 rounded">
                                  Auto
                                </span>
                              )}
                            </td>

                            {/* Clear button */}
                            <td className="px-3 py-3 text-center">
                              {line.quantityToDeliver > 0 &&
                                !isFullyDelivered && (
                                  <button
                                    type="button"
                                    onClick={() => handleRevertLine(index)}
                                    className="text-red-400 hover:text-red-600 p-1.5 hover:bg-red-50 rounded-lg transition"
                                    title="Clear"
                                  >
                                    <FaTrash size={13} />
                                  </button>
                                )}
                            </td>
                          </tr>
                        );
                      })}

                      {formData.deliveryLines.length === 0 && (
                        <tr>
                          <td
                            colSpan="7"
                            className="px-6 py-10 text-center text-gray-400 italic"
                          >
                            Select a Sales Order to see its items.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 4: Summary footer */}
          {selectedSO && totalUnitsToDeliver > 0 && (
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                <FaCheckCircle className="text-green-500 shrink-0" />
                <p className="text-sm text-gray-700">
                  Delivering{" "}
                  <span className="font-bold text-indigo-700">
                    {totalUnitsToDeliver} unit(s)
                  </span>{" "}
                  across{" "}
                  <span className="font-bold">
                    {
                      formData.deliveryLines.filter(
                        (l) => l.quantityToDeliver > 0,
                      ).length
                    }{" "}
                    line(s)
                  </span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Estimated Value</p>
                <p className="text-lg font-bold text-gray-900">
                  {formatCurrency(estimatedTotal)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ── FOOTER ── */}
        <div className="flex-shrink-0 border-t bg-gray-50 px-6 py-4 flex justify-between items-center">
          <p className="text-xs text-gray-400 italic">
            {hasPartialLines
              ? "⚠ Some lines are partially fulfilled. Remaining can be delivered later."
              : ""}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-white border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition shadow-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isLoading || !selectedSO || totalUnitsToDeliver === 0}
              className="px-5 py-2.5 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition shadow-md disabled:opacity-50 flex items-center gap-2"
            >
              {isLoading && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
              )}
              <FaTruck /> Confirm Delivery
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddDeliveryOrder;
