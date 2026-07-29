"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { Icon } from "@iconify/react/dist/iconify.js";
import toast from "react-hot-toast";
import { createIncomeExpense, updateIncomeExpense } from "@/services/incomeExpenseApi";

const TYPE_OPTIONS = [
  {
    value: "income",
    label: "Income",
    icon: "mdi:trending-up",
    accent: "#10B981",
    soft: "rgba(16, 185, 129, 0.12)",
  },
  {
    value: "expense",
    label: "Expense",
    icon: "mdi:trending-down",
    accent: "#EF4444",
    soft: "rgba(239, 68, 68, 0.12)",
  },
];

function toDateInputValue(d) {
  if (!d) return new Date().toISOString().slice(0, 10);
  try {
    const date = new Date(d);
    if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10);
    const tz = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - tz).toISOString().slice(0, 10);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const IncomeExpenseModal = ({ open, setOpen, entry, packageName, onSuccess }) => {
  const isEdit = Boolean(entry?._id);
  const [type, setType] = useState("income");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(toDateInputValue(null));
  const [userName, setUserName] = useState("");
  const [notes, setNotes] = useState("");
  const [isClear, setIsClear] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (entry) {
      setType(entry.type || "income");
      setTitle(entry.title || "");
      setAmount(entry.amount != null ? String(entry.amount) : "");
      setDate(toDateInputValue(entry.date));
      setUserName(entry.userName || "");
      setNotes(entry.notes || "");
      setIsClear(Boolean(entry.isClear));
    } else {
      setType("income");
      setTitle("");
      setAmount("");
      setDate(toDateInputValue(null));
      setUserName("");
      setNotes("");
      setIsClear(false);
    }
  }, [entry, open]);

  const activeOption = useMemo(() => TYPE_OPTIONS.find((o) => o.value === type) || TYPE_OPTIONS[0], [type]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!packageName) {
      toast.error("Select an app first");
      return;
    }
    if (!title.trim()) {
      toast.error("Please enter a title");
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < 0) {
      toast.error("Amount must be a number ≥ 0");
      return;
    }
    if (!date) {
      toast.error("Please pick a date");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        packageName,
        type,
        title: title.trim(),
        amount: amt,
        date,
        userName: userName.trim(),
        notes: notes.trim(),
        isClear,
      };
      if (isEdit) {
        await updateIncomeExpense(entry._id, payload);
        toast.success("Entry updated");
      } else {
        await createIncomeExpense(payload);
        toast.success("Entry added");
      }
      setOpen(false);
      onSuccess?.();
    } catch (err) {
      console.error("Error saving income/expense:", err);
      toast.error(err?.response?.data?.message || "Failed to save entry");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal show={open} onHide={() => !loading && setOpen(false)} centered size="md" className="modern-modal">
      <Modal.Header
        className="border-0 pb-0"
        style={{
          background: `linear-gradient(135deg, ${activeOption.soft} 0%, rgba(72, 127, 255, 0.08) 100%)`,
          padding: "24px 28px",
          borderRadius: "16px 16px 0 0",
        }}
      >
        <div className="w-100">
          <div className="d-flex align-items-center gap-2">
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: `linear-gradient(135deg, ${activeOption.accent}, #6366F1)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: `0 6px 16px ${activeOption.accent}55`,
              }}
            >
              <Icon icon={activeOption.icon} className="text-white" style={{ fontSize: 22 }} />
            </div>
            <div className="flex-grow-1">
              <h4 className="mb-0 fw-bold" style={{ color: "#1F2937", fontSize: 22 }}>
                {isEdit ? "Edit entry" : "Add entry"}
              </h4>
              <p className="mb-0 text-muted" style={{ fontSize: 13 }}>
                {packageName ? <>For <span className="fw-semibold">{packageName}</span></> : "Select an app first"}
              </p>
            </div>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body style={{ padding: 28, background: "#F9FAFB" }}>
        <form onSubmit={handleSubmit}>
          {/* Type toggle */}
          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: 14 }}>
              Type <span className="text-danger">*</span>
            </label>
            <div className="d-flex gap-2">
              {TYPE_OPTIONS.map((opt) => {
                const active = type === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setType(opt.value)}
                    className="flex-grow-1 d-flex align-items-center justify-content-center gap-2 py-3 border-0"
                    style={{
                      background: active ? opt.soft : "#fff",
                      color: active ? opt.accent : "#6B7280",
                      borderRadius: 12,
                      border: `2px solid ${active ? opt.accent : "#E5E7EB"}`,
                      fontWeight: 600,
                      fontSize: 14,
                      transition: "all 0.2s ease",
                      cursor: "pointer",
                      boxShadow: active ? `0 4px 12px ${opt.accent}30` : "none",
                    }}
                  >
                    <Icon icon={opt.icon} style={{ fontSize: 20 }} />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div className="mb-3">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: 14 }}>
              Title <span className="text-danger">*</span>
            </label>
            <div className="position-relative">
              <Icon icon="mdi:format-title" style={iconLeftStyle} />
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Hosting renewal"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={inputStyle}
                required
                autoFocus
              />
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-12 col-sm-6">
              <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: 14 }}>
                Amount <span className="text-danger">*</span>
              </label>
              <div className="position-relative">
                <Icon icon="mdi:currency-usd" style={iconLeftStyle} />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  className="form-control"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  style={inputStyle}
                  required
                />
              </div>
            </div>
            <div className="col-12 col-sm-6">
              <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: 14 }}>
                Date <span className="text-danger">*</span>
              </label>
              <div className="position-relative">
                <Icon icon="mdi:calendar-month-outline" style={iconLeftStyle} />
                <input
                  type="date"
                  className="form-control"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  style={inputStyle}
                  required
                />
              </div>
            </div>
          </div>

          {/* User name */}
          <div className="mb-3">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: 14 }}>
              User name <span className="text-muted small fw-normal">(optional)</span>
            </label>
            <div className="position-relative">
              <Icon icon="mdi:account-outline" style={iconLeftStyle} />
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Dhruvik / Vendor name"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Cleared / settled toggle */}
          <div className="mb-3">
            <label
              className="d-flex align-items-center gap-3 p-3"
              style={{
                cursor: "pointer",
                borderRadius: 12,
                border: `1px solid ${isClear ? "#10B981" : "#E5E7EB"}`,
                background: isClear ? "rgba(16, 185, 129, 0.08)" : "#fff",
                transition: "all 0.2s ease",
              }}
            >
              <input
                type="checkbox"
                className="form-check-input m-0"
                checked={isClear}
                onChange={(e) => setIsClear(e.target.checked)}
                style={{ width: 20, height: 20, cursor: "pointer" }}
              />
              <div className="flex-grow-1 min-w-0">
                <div className="d-flex align-items-center gap-2">
                  <Icon
                    icon={isClear ? "mdi:check-decagram" : "mdi:clock-outline"}
                    style={{ fontSize: 18, color: isClear ? "#10B981" : "#9CA3AF" }}
                  />
                  <span className="fw-semibold" style={{ color: "#1F2937", fontSize: 14 }}>
                    Mark as cleared
                  </span>
                </div>
                <div className="text-muted small mt-1">
                  {isClear
                    ? "This entry is settled (money has been paid or received)."
                    : "Leave unchecked if the amount is still pending / unsettled."}
                </div>
              </div>
            </label>
          </div>

          {/* Notes */}
          <div className="mb-4">
            <label className="form-label fw-semibold mb-2" style={{ color: "#374151", fontSize: 14 }}>
              Notes <span className="text-muted small fw-normal">(optional)</span>
            </label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="Reference, invoice number, etc."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{
                borderRadius: 10,
                border: "1px solid #E5E7EB",
                fontSize: 14,
                padding: 12,
                resize: "vertical",
              }}
            />
          </div>

          <div className="d-flex gap-2 justify-content-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn"
              style={{
                borderRadius: 10,
                padding: "10px 22px",
                fontWeight: 600,
                background: "#fff",
                border: "1px solid #E5E7EB",
                color: "#374151",
              }}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn d-flex align-items-center gap-2"
              style={{
                borderRadius: 10,
                padding: "10px 22px",
                fontWeight: 600,
                color: "#fff",
                background: `linear-gradient(135deg, ${activeOption.accent} 0%, #6366F1 100%)`,
                border: "none",
                boxShadow: `0 6px 16px ${activeOption.accent}55`,
              }}
              disabled={loading || !packageName}
            >
              {loading ? (
                <>
                  <div className="spinner-border spinner-border-sm" style={{ width: 16, height: 16 }} />
                  Saving…
                </>
              ) : (
                <>
                  <Icon icon={isEdit ? "mdi:content-save-edit-outline" : "mdi:plus-circle"} style={{ fontSize: 18 }} />
                  {isEdit ? "Save changes" : "Add entry"}
                </>
              )}
            </button>
          </div>
        </form>
      </Modal.Body>
    </Modal>
  );
};

const iconLeftStyle = {
  position: "absolute",
  left: 12,
  top: "50%",
  transform: "translateY(-50%)",
  fontSize: 20,
  color: "#9CA3AF",
  zIndex: 1,
  pointerEvents: "none",
};

const inputStyle = {
  borderRadius: 10,
  border: "1px solid #E5E7EB",
  fontSize: 14,
  height: 46,
  paddingLeft: 42,
};

export default IncomeExpenseModal;
