"use client";

import { useState, useEffect, useCallback } from "react";
import { Modal, Button, Form } from "react-bootstrap";
import { Icon } from "@iconify/react/dist/iconify.js";
import toast from "react-hot-toast";
import { updateAppReview } from "@/services/appReviewApi";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

/** Pre-filled reply when admin picks a terminal status — editable before save. */
const DEFAULT_REPLY_APPROVED =
  "Thank you! Your store review screenshot has been approved. Bonus credits were added to your wallet when applicable. We appreciate your support!";

const DEFAULT_REPLY_REJECTED =
  "Thank you for your submission. We could not approve this review screenshot. Please upload a valid public store review image and try again.";

const SKIP_REASON_HINTS = {
  no_device_token: "user has no device token saved",
  firebase_not_configured: "Firebase is not configured for this app package",
  missing_package: "missing package name",
  send_failed: "push delivery failed — check server logs",
};

export default function AppReviewUpdateModal({ open, onHide, review, onSaved }) {
  const [status, setStatus] = useState("pending");
  const [creditPoints, setCreditPoints] = useState("");
  const [replyMessage, setReplyMessage] = useState("");
  const [notifyUser, setNotifyUser] = useState(false);
  const [loading, setLoading] = useState(false);

  /** When modal opens — load saved review; do not overwrite with templates. */
  useEffect(() => {
    if (!review || !open) return;
    setStatus(review.status || "pending");
    setCreditPoints(
      review.creditPoints != null && review.creditPoints !== "" ? String(review.creditPoints) : "",
    );
    setReplyMessage(review.replyMessage || "");
    setNotifyUser(false);
  }, [review, open]);

  const applyDefaultReplyForStatus = useCallback((nextStatus) => {
    if (nextStatus === "approved") setReplyMessage(DEFAULT_REPLY_APPROVED);
    else if (nextStatus === "rejected") setReplyMessage(DEFAULT_REPLY_REJECTED);
    else setReplyMessage("");
  }, []);

  const handleStatusChange = (nextStatus) => {
    setStatus(nextStatus);
    applyDefaultReplyForStatus(nextStatus);
  };

  const applyQuickCredits = (n) => {
    handleStatusChange("approved");
    setCreditPoints(String(n));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!review?._id) return;

    let creditsPayload = null;
    if (creditPoints.trim() === "") {
      creditsPayload = null;
    } else {
      const n = Number(creditPoints);
      if (!Number.isFinite(n) || n < 0) {
        toast.error("Credit points must be empty or a non‑negative number");
        return;
      }
      creditsPayload = n;
    }

    const trimmedReply = replyMessage.trim();
    const payload = {
      status,
      creditPoints: creditsPayload,
      replyMessage: trimmedReply === "" ? null : trimmedReply,
      notifyUser:
        notifyUser &&
        (status === "approved" || status === "rejected"),
    };

    setLoading(true);
    try {
      const data = await updateAppReview(review._id, payload);

      let msg = "Review updated.";
      if (payload.notifyUser) {
        if (data?.notificationSent) msg += " User was notified by push.";
        else {
          const code = data?.notificationSkippedReason;
          const hint = SKIP_REASON_HINTS[code] || code || "unknown";
          msg += ` Push was not sent (${hint}).`;
        }
      }

      toast.success(msg);
      onHide();
      onSaved?.();
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.message || "Failed to update review");
    } finally {
      setLoading(false);
    }
  };

  const canNotify = status === "approved" || status === "rejected";

  return (
    <Modal show={open} onHide={onHide} size="lg" centered scrollable>
      <Modal.Header closeButton className="border-0 pb-0">
        <Modal.Title className="d-flex align-items-center gap-2 fw-bold">
          <Icon icon="mdi:storefront-edit-outline" className="text-primary-600" style={{ fontSize: 26 }} />
          Review submission
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="pt-12">
        {review && (
          <div className="row g-4">
            <div className="col-md-5">
              <div className="rounded-3 overflow-hidden border bg-neutral-50 position-relative" style={{ aspectRatio: "3/4", maxHeight: 320 }}>
                {review.reviewImage ? (
                  <a href={review.reviewImage} target="_blank" rel="noopener noreferrer" className="d-block w-100 h-100">
                    <img
                      src={review.reviewImage}
                      alt="Review"
                      className="w-100 h-100 object-fit-contain bg-dark bg-opacity-10"
                      style={{ maxHeight: 320 }}
                    />
                  </a>
                ) : (
                  <div className="d-flex align-items-center justify-content-center h-100 text-muted small p-3">No image</div>
                )}
              </div>
              <p className="text-muted small mt-2 mb-0">
                <Icon icon="mdi:open-in-new" className="me-1" />
                Click image to open full URL
              </p>
            </div>
            <div className="col-md-7">
              <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3">
                  <Form.Label className="fw-semibold small text-secondary-light">Status</Form.Label>
                  <Form.Select value={status} onChange={(e) => handleStatusChange(e.target.value)} className="radius-8">
                    {STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Text className="text-muted">
                    Choosing <strong>Approved</strong> or <strong>Rejected</strong> fills the reply box with a default message you can edit.
                  </Form.Text>
                </Form.Group>

                <Form.Group className="mb-3">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
                    <Form.Label className="fw-semibold small text-secondary-light mb-0">Reward credits</Form.Label>
                    <div className="d-flex flex-wrap gap-1">
                      {[5, 10, 25, 50].map((n) => (
                        <button
                          key={n}
                          type="button"
                          className="btn btn-sm btn-outline-primary radius-8 py-0 px-2"
                          onClick={() => applyQuickCredits(n)}
                        >
                          +{n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Form.Control
                    type="number"
                    min={0}
                    step={1}
                    placeholder="Leave empty for no reward change"
                    value={creditPoints}
                    onChange={(e) => setCreditPoints(e.target.value)}
                    className="radius-8"
                  />
                  <Form.Text className="text-muted d-block mt-1">
                    When <strong>Approved</strong>, only the <em>increase</em> over the last saved value is added to the user&apos;s wallet.
                  </Form.Text>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="fw-semibold small text-secondary-light">Reply / note (optional)</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={4}
                    placeholder="Shown in admin history; also used as the push body when you notify the user."
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    className="radius-8"
                  />
                </Form.Group>

                {canNotify ? (
                  <Form.Group className="mb-3">
                    <div className="d-flex gap-12 align-items-start p-12 radius-8 border bg-primary-50">
                      <Form.Check
                        type="checkbox"
                        id="app-review-notify-user"
                        className="mt-1 flex-shrink-0"
                        checked={notifyUser}
                        onChange={(e) => setNotifyUser(e.target.checked)}
                        label={
                          <div>
                            <span className="fw-semibold d-flex align-items-center gap-6">
                              <Icon icon="mdi:bell-ring-outline" className="text-primary-600" />
                              Notify user
                            </span>
                            <div className="small text-muted mt-4 lh-sm">
                              Sends a <strong>push notification</strong> for this submission (Approved / Rejected). Message text uses your reply
                              above, or a default intro if empty.
                            </div>
                          </div>
                        }
                      />
                    </div>
                  </Form.Group>
                ) : null}

                <div className="d-flex flex-wrap gap-2 justify-content-end pt-2">
                  <Button variant="light" className="radius-8 border" type="button" onClick={onHide} disabled={loading}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit" className="radius-8 px-4" disabled={loading}>
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" />
                        Saving…
                      </>
                    ) : (
                      <>
                        <Icon icon="mdi:content-save-check" className="me-1" />
                        Save changes
                      </>
                    )}
                  </Button>
                </div>
              </Form>
            </div>
          </div>
        )}
      </Modal.Body>
    </Modal>
  );
}
