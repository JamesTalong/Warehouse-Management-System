import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useReactToPrint } from "react-to-print";
import {
  X,
  Truck,
  Package,
  AlertCircle,
  Printer,
  Eye,
  CheckCircle,
  Ban,
  TrendingUp,
  ChevronDown,
  ChevronRight,
  ShoppingCart,
} from "lucide-react";
import Loader from "../loader/Loader";
import { domain } from "../../security";
import DeliveryOrderPrint from "../Admin/DeliveryOrders/DeliveryOrdersModule/DeliveryOrderPrint";

const fmt = (v) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    v || 0,
  );

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-PH") : "—");

const StatusBadge = ({ status, isVoid }) => {
  if (isVoid)
    return (
      <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-red-100 text-red-600">
        <Ban size={10} /> Voided
      </span>
    );
  const cfg = {
    Sold: {
      cls: "bg-green-100 text-green-700",
      icon: <CheckCircle size={10} />,
    },
    Voided: { cls: "bg-red-100 text-red-600", icon: <Ban size={10} /> },
    Pending: {
      cls: "bg-amber-100 text-amber-700",
      icon: <AlertCircle size={10} />,
    },
  };
  const c = cfg[status] || {
    cls: "bg-gray-100 text-gray-500",
    icon: <Package size={10} />,
  };
  return (
    <span
      className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${c.cls}`}
    >
      {c.icon} {status}
    </span>
  );
};

// ─── Expandable DO Detail Row ─────────────────────────────────────────────────
const DODetailRow = ({ doRecord, onPrint }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr
        className={`border-b border-slate-100 hover:bg-slate-50 transition cursor-pointer ${doRecord.isVoid ? "opacity-60" : ""}`}
        onClick={() => setOpen((o) => !o)}
      >
        <td className="px-4 py-3 text-slate-400">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </td>
        <td className="px-4 py-3">
          <div className="font-semibold text-slate-800 text-sm">
            {doRecord.deliveryOrderNumber}
          </div>
          {doRecord.salesOrderNumber && (
            <div className="text-[10px] text-slate-400">
              SO: {doRecord.salesOrderNumber}
            </div>
          )}
        </td>
        <td className="px-4 py-3 text-sm text-slate-600">
          {fmtDate(doRecord.date)}
        </td>
        <td className="px-4 py-3">
          <StatusBadge status={doRecord.status} isVoid={doRecord.isVoid} />
        </td>
        <td className="px-4 py-3 text-right font-mono font-bold text-slate-800">
          {fmt(doRecord.totalAmount)}
        </td>
        <td
          className="px-4 py-3 text-right"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => onPrint(doRecord)}
            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition"
          >
            <Printer size={15} />
          </button>
        </td>
      </tr>
      {open && (
        <tr className="bg-slate-50/60">
          <td colSpan="6" className="px-8 py-3">
            <div className="text-[10px] font-black uppercase text-slate-400 mb-2 flex items-center gap-1">
              <Package size={11} /> Items Delivered
            </div>
            {(doRecord.deliveryOrderItems || []).length === 0 ? (
              <p className="text-xs text-slate-400 italic">No items.</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-500 text-[10px] uppercase border-b border-slate-200">
                    <th className="pb-1 text-left font-bold">Product</th>
                    <th className="pb-1 text-center font-bold w-16">Qty</th>
                    <th className="pb-1 text-right font-bold w-28">
                      Unit Price
                    </th>
                    <th className="pb-1 text-right font-bold w-28">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doRecord.deliveryOrderItems.map((item) => (
                    <tr key={item.id}>
                      <td className="py-1 text-slate-700 font-medium">
                        {item.productName}
                      </td>
                      <td className="py-1 text-center text-slate-600">
                        {item.quantity ?? item.quantityDelivered}
                      </td>
                      <td className="py-1 text-right text-slate-600">
                        {fmt(item.unitPrice)}
                      </td>
                      <td className="py-1 text-right font-bold text-slate-800">
                        {fmt(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {doRecord.remarks && (
              <p className="mt-2 text-[10px] text-slate-400 italic">
                Remarks: {doRecord.remarks}
              </p>
            )}
          </td>
        </tr>
      )}
    </>
  );
};

// ─── Main Modal ───────────────────────────────────────────────────────────────
const SODeliveriesModal = ({ sourceId, sourceType, label, onClose }) => {
  const [deliveryOrders, setDeliveryOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [printTarget, setPrintTarget] = useState(null);
  const printRef = useRef();

  const handlePrintAction = useReactToPrint({
    content: () => printRef.current,
    documentTitle: "Delivery Order",
  });
  const handlePrint = (doRecord) => {
    setPrintTarget(doRecord);
    setTimeout(() => handlePrintAction(), 200);
  };

  useEffect(() => {
    const fetchDOs = async () => {
      setLoading(true);
      try {
        // For quotes: fetch chain then extract DOs
        if (sourceType === "quote") {
          const r = await axios.get(
            `${domain}/api/SalesQuotations/${sourceId}/document-chain`,
          );
          const chain = r.data;
          const allDOs = [];
          (chain.salesOrders || []).forEach((so) => {
            (so.deliveryOrders || []).forEach((d) => {
              allDOs.push({ ...d, salesOrderNumber: so.salesOrderNumber });
            });
          });
          // Fetch full DO detail for items
          const detailedDOs = await Promise.all(
            allDOs.map(async (d) => {
              try {
                const full = await axios.get(`${domain}/api/DeliveryOrders`);
                const found = full.data.find((x) => x.id === d.id);
                return found
                  ? { ...found, salesOrderNumber: d.salesOrderNumber }
                  : d;
              } catch {
                return d;
              }
            }),
          );
          setDeliveryOrders(detailedDOs);
        } else {
          // salesOrder type: direct call
          const r = await axios.get(
            `${domain}/api/DeliveryOrders/bySO/${sourceId}`,
          );
          setDeliveryOrders(r.data);
        }
      } catch {
        toast.error("Failed to load Delivery Orders.");
      } finally {
        setLoading(false);
      }
    };
    fetchDOs();
  }, [sourceId, sourceType]);

  const totalDelivered = deliveryOrders
    .filter((d) => !d.isVoid)
    .reduce((s, d) => s + (d.totalAmount || 0), 0);

  const activeCount = deliveryOrders.filter((d) => !d.isVoid).length;
  const voidedCount = deliveryOrders.filter((d) => d.isVoid).length;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="flex flex-col bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-indigo-600 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Truck size={20} />
            </div>
            <div>
              <h2 className="font-bold text-lg leading-none">
                Delivery Orders
              </h2>
              <p className="text-indigo-200 text-xs mt-0.5">
                {sourceType === "quote" ? "Linked to" : "Against"}: {label}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Stats Strip */}
        {!loading && (
          <div className="bg-indigo-50 border-b border-indigo-100 px-6 py-3 flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle size={15} className="text-green-600" />
              <span className="text-slate-600">
                {activeCount} active DO{activeCount !== 1 ? "s" : ""}
              </span>
            </div>
            {voidedCount > 0 && (
              <div className="flex items-center gap-2">
                <Ban size={15} className="text-red-400" />
                <span className="text-slate-500">{voidedCount} voided</span>
              </div>
            )}
            <div className="ml-auto font-bold text-slate-800">
              Total Delivered: {fmt(totalDelivered)}
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-grow overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader />
            </div>
          ) : deliveryOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Truck size={40} className="mb-3 opacity-30" />
              <p className="font-medium">No Delivery Orders yet</p>
              <p className="text-sm mt-1">
                Delivery Orders will appear here once created.
              </p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase sticky top-0">
                <tr>
                  <th className="w-8 px-4 py-3"></th>
                  <th className="px-4 py-3 text-left">DO Number</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Print</th>
                </tr>
              </thead>
              <tbody>
                {deliveryOrders.map((doRecord) => (
                  <DODetailRow
                    key={doRecord.id}
                    doRecord={doRecord}
                    onPrint={handlePrint}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-200 text-slate-700 font-bold text-sm rounded-lg hover:bg-slate-300 transition"
          >
            Close
          </button>
        </div>
      </div>

      {/* Hidden Print */}
      <div style={{ display: "none" }}>
        <DeliveryOrderPrint ref={printRef} data={printTarget} />
      </div>
    </div>
  );
};

export default SODeliveriesModal;
