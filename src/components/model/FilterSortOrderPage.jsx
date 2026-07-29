"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Icon } from "@iconify/react/dist/iconify.js";
import { Modal } from "react-bootstrap";
import axiosInstance from "@/axiosInstance/axiosInstance";
import toast from "react-hot-toast";
import { useImageUrl } from "@/lib/imageUtils";
import {
  resolveFilterVideoSrc,
  playVideoOnHover,
  pauseVideoOnHoverLeave,
} from "@/lib/filterMediaUtils";
import useFilterList from "@/hook/useFilterList";
import { useApp } from "@/context/AppContext";

const filterBelongsToApp = (filter, packageName) =>
  packageName && (filter?.packageName || "").trim() === (packageName || "").trim();

const getOrderForPackage = (filter) => {
  if (typeof filter?.order === "number") return filter.order;
  return null;
};

function DroppableZone({ id, children, isEmpty, className, style }) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={className}
      style={{
        minHeight: isEmpty ? 120 : undefined,
        borderRadius: 12,
        transition: "background 0.2s, border-color 0.2s",
        background: isOver ? "rgba(72, 127, 255, 0.06)" : "transparent",
        border: isOver ? "2px dashed var(--bs-primary, #487FFF)" : "2px dashed transparent",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function SortableFilterTile({
  id,
  filter,
  index,
  onImageClick,
  showAddToOrdered = false,
  onAddToOrdered,
}) {
  const getImageUrl = useImageUrl();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
    zIndex: isDragging ? 1000 : 1,
  };

  const videoSrc = resolveFilterVideoSrc(filter, getImageUrl);
  const imgSrc = filter.image ? getImageUrl(filter.image) : "";
  const previewUrl = videoSrc || imgSrc || null;
  const previewIsVideo = Boolean(videoSrc);
  const title = filter.name?.trim() || `Filter ${index + 1}`;

  return (
    <div ref={setNodeRef} style={style} {...attributes} className="position-relative" title={title}>
      <div
        className="rounded-3 overflow-hidden border position-relative shadow-sm filter-sort-tile-inner"
        style={{
          aspectRatio: "2 / 3",
          cursor: "default",
          borderColor: isDragging ? "#487FFF" : "#e9ecef",
          boxShadow: isDragging ? "0 8px 24px rgba(72,127,255,0.25)" : "0 1px 4px rgba(0,0,0,0.08)",
          transition: "border-color 0.15s, box-shadow 0.15s",
        }}
      >
        {videoSrc ? (
          <video
            src={videoSrc}
            muted
            loop
            playsInline
            preload="metadata"
            className="w-100 h-100 object-fit-cover d-block"
            style={{ minHeight: 0 }}
            onMouseEnter={playVideoOnHover}
            onMouseLeave={pauseVideoOnHoverLeave}
          />
        ) : imgSrc ? (
          <img
            src={imgSrc}
            alt=""
            className="w-100 h-100 object-fit-cover d-block"
            draggable={false}
          />
        ) : (
          <div
            className="w-100 h-100 d-flex align-items-center justify-content-center bg-neutral-200"
            style={{ minHeight: 0 }}
          >
            <Icon icon="mdi:movie-open-off-outline" className="text-secondary" style={{ fontSize: "28px" }} />
          </div>
        )}

        <div
          className="position-absolute top-0 start-0 m-1 px-2 py-0 rounded-2 fw-bold text-white"
          style={{
            background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
            fontSize: "11px",
            lineHeight: "1.6",
            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
            zIndex: 2,
          }}
        >
          {index + 1}
        </div>

        <button
          type="button"
          className="position-absolute top-0 end-0 btn btn-light border-0 p-1 m-1 rounded-2 shadow-sm"
          style={{ zIndex: 3, width: "28px", height: "28px", lineHeight: 1 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (previewUrl && onImageClick) onImageClick({ url: previewUrl, isVideo: previewIsVideo });
          }}
          title="Preview"
        >
          <Icon icon="mdi:magnify" style={{ fontSize: "16px" }} />
        </button>

        <div
          className="position-absolute bottom-0 start-0 end-0"
          style={{
            height: "42%",
            background: "linear-gradient(to top, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.12) 50%, transparent 100%)",
            pointerEvents: "none",
            zIndex: 1,
          }}
        />

        <span
          className="position-absolute bottom-0 start-0 end-0 text-white text-truncate small px-2 text-center pb-1"
          style={{
            fontSize: "10px",
            textShadow: "0 1px 3px rgba(0,0,0,0.9)",
            pointerEvents: "none",
            zIndex: 2,
            maxWidth: "100%",
          }}
        >
          {title}
        </span>

        <button
          type="button"
          ref={setActivatorNodeRef}
          {...listeners}
          className="position-absolute border-0 d-flex align-items-center justify-content-center rounded-3"
          style={{
            left: "50%",
            bottom: "22px",
            transform: "translateX(-50%)",
            zIndex: 4,
            cursor: "grab",
            touchAction: "none",
            background: "rgba(255,255,255,0.95)",
            boxShadow: "0 2px 10px rgba(0,0,0,0.2)",
            padding: "6px 14px",
          }}
          title="Drag to reorder (use grip)"
          aria-label="Drag to reorder"
        >
          <Icon icon="mdi:dots-grid" style={{ fontSize: "22px", color: "#4b5563", lineHeight: 1, pointerEvents: "none" }} />
        </button>

        {showAddToOrdered && (
          <button
            type="button"
            className="position-absolute btn btn-primary border-0 rounded-circle d-flex align-items-center justify-content-center shadow-sm p-0"
            style={{
              right: 6,
              bottom: 52,
              zIndex: 5,
              width: "34px",
              height: "34px",
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onAddToOrdered?.(filter);
            }}
            title="Move to ordered list"
            aria-label="Move to ordered list"
          >
            <Icon icon="mdi:arrow-up" className="text-white" style={{ fontSize: "22px" }} />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Full-page filter reorder UI (replaces modal).
 */
export default function FilterSortOrderPage({ category_id }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryName = searchParams.get("name");
  const ctypeBack = searchParams.get("ctype");

  const defaultBackQs = new URLSearchParams();
  if (categoryName) defaultBackQs.set("name", categoryName);
  if (ctypeBack === "image" || ctypeBack === "video") defaultBackQs.set("ctype", ctypeBack);
  const defaultBack = `/category-list/${category_id}${defaultBackQs.toString() ? `?${defaultBackQs.toString()}` : ""}`;
  const fromParam = searchParams.get("from");
  const backHref =
    fromParam && fromParam.startsWith("/category-list") && !fromParam.startsWith("//")
      ? fromParam
      : defaultBack;

  const { data, isLoading, error, mutate } = useFilterList(category_id);
  const { selectedApp, appsLoading } = useApp();
  const packageName = selectedApp?.packageName;
  const allFilters = data?.filter_data || [];

  const [orderedFilters, setOrderedFilters] = useState([]);
  const [unorderedFilters, setUnorderedFilters] = useState([]);
  const [saving, setSaving] = useState(false);
  const [mediaPreview, setMediaPreview] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const appFilters = useMemo(() => {
    if (!packageName) return [];
    return allFilters.filter((f) => filterBelongsToApp(f, packageName));
  }, [allFilters, packageName]);

  useEffect(() => {
    if (error) toast.error("Failed to fetch filter list");
  }, [error]);

  useEffect(() => {
    const ordered = appFilters
      .filter((f) => getOrderForPackage(f) !== null)
      .sort((a, b) => getOrderForPackage(a) - getOrderForPackage(b));
    const unordered = appFilters.filter((f) => getOrderForPackage(f) === null);
    setOrderedFilters(ordered);
    setUnorderedFilters(unordered);
  }, [appFilters, packageName]);

  const goBack = () => {
    router.push(backHref);
  };

  const handleDragEnd = (event) => {
    const ORDERED_DROP_ID = "ordered-drop";
    const UNORDERED_DROP_ID = "unordered-drop";
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;
    if (activeId === overId) return;

    const orderedIndexActive = orderedFilters.findIndex((item) => item._id === activeId);
    const orderedIndexOver = orderedFilters.findIndex((item) => item._id === overId);
    const unorderedIndexActive = unorderedFilters.findIndex((item) => item._id === activeId);
    const unorderedIndexOver = unorderedFilters.findIndex((item) => item._id === overId);

    let newOrdered = [...orderedFilters];
    let newUnordered = [...unorderedFilters];

    if (overId === ORDERED_DROP_ID) {
      if (orderedIndexActive !== -1) {
        const [moved] = newOrdered.splice(orderedIndexActive, 1);
        newOrdered.push(moved);
      } else if (unorderedIndexActive !== -1) {
        const [moved] = newUnordered.splice(unorderedIndexActive, 1);
        newOrdered.push(moved);
      }
    } else if (overId === UNORDERED_DROP_ID) {
      if (unorderedIndexActive !== -1) {
        const [moved] = newUnordered.splice(unorderedIndexActive, 1);
        newUnordered.push(moved);
      } else if (orderedIndexActive !== -1) {
        const [moved] = newOrdered.splice(orderedIndexActive, 1);
        newUnordered.push(moved);
      }
    } else if (orderedIndexActive !== -1 && orderedIndexOver !== -1) {
      newOrdered = arrayMove(newOrdered, orderedIndexActive, orderedIndexOver);
    } else if (unorderedIndexActive !== -1 && unorderedIndexOver !== -1) {
      newUnordered = arrayMove(newUnordered, unorderedIndexActive, unorderedIndexOver);
    } else if (unorderedIndexActive !== -1 && orderedIndexOver !== -1) {
      const [moved] = newUnordered.splice(unorderedIndexActive, 1);
      newOrdered.splice(orderedIndexOver, 0, moved);
    } else if (orderedIndexActive !== -1 && unorderedIndexOver !== -1) {
      const [moved] = newOrdered.splice(orderedIndexActive, 1);
      newUnordered.splice(unorderedIndexOver, 0, moved);
    }

    setOrderedFilters(newOrdered);
    setUnorderedFilters(newUnordered);
  };

  const handleSave = async () => {
    if (!packageName) {
      toast.error("Please select an app to update filter order.");
      return;
    }
    setSaving(true);
    try {
      const orderedPayload = orderedFilters.map((filter, index) => ({
        _id: filter._id,
        order: index + 1,
      }));
      const unorderedPayload = unorderedFilters.map((filter) => ({
        _id: filter._id,
        order: null,
      }));
      const payload = { packageName, filters: [...orderedPayload, ...unorderedPayload] };

      await axiosInstance.post("admin/filter/update/filterOrder", payload);
      toast.success("Filter order updated successfully");
      await mutate();
      router.push(backHref);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update filter order");
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleMoveAllToOrdered = () => {
    if (!packageName || unorderedFilters.length === 0) return;
    setOrderedFilters((prev) => [...prev, ...unorderedFilters]);
    setUnorderedFilters([]);
  };

  const handleMoveAllToUnordered = () => {
    if (!packageName || orderedFilters.length === 0) return;
    setUnorderedFilters((prev) => [...orderedFilters, ...prev]);
    setOrderedFilters([]);
  };

  const handlePromoteOneToOrdered = (filter) => {
    if (!filter?._id) return;
    setUnorderedFilters((prev) => prev.filter((f) => f._id !== filter._id));
    setOrderedFilters((prev) => [...prev, filter]);
  };

  const gridStyle = { display: "grid", gap: "10px" };

  const subtitle = categoryName ? `Category: ${categoryName}` : "Reorder filter thumbnails";

  return (
    <>
      <div className="card border-0 shadow-sm radius-12 overflow-hidden filter-sort-order-page">
        <div
          className="card-header border-0 py-3 px-3 px-md-4"
          style={{
            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(108, 92, 231, 0.1) 100%)",
          }}
        >
          <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3 flex-grow-1" style={{ minWidth: "200px" }}>
              <button
                type="button"
                onClick={goBack}
                className="btn btn-light border rounded-3 d-flex align-items-center justify-content-center flex-shrink-0"
                style={{ width: "44px", height: "44px" }}
                title="Back to filters"
              >
                <Icon icon="mdi:arrow-left" style={{ fontSize: "22px" }} />
              </button>
              <div>
                <h4 className="mb-0 fw-bold text-dark" style={{ fontSize: "1.25rem" }}>
                  Edit filter order
                </h4>
                <p className="mb-0 text-muted small mt-1">{subtitle}</p>
                <p className="mb-0 text-muted small">
                  Drag tiles to reorder · Magnify = preview · Numbers = display order
                </p>
              </div>
            </div>
            <div className="d-flex align-items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={goBack}
                className="btn btn-light border rounded-3 px-3 py-2 fw-semibold"
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="btn border-0 rounded-3 px-4 py-2 fw-semibold text-white"
                disabled={
                  saving ||
                  (orderedFilters.length === 0 && unorderedFilters.length === 0) ||
                  !packageName
                }
                style={{
                  background:
                    saving || (orderedFilters.length === 0 && unorderedFilters.length === 0)
                      ? "#9ca3af"
                      : "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                  boxShadow:
                    saving || (orderedFilters.length === 0 && unorderedFilters.length === 0)
                      ? "none"
                      : "0 4px 12px rgba(72, 127, 255, 0.3)",
                }}
              >
                {saving ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Icon icon="lucide:check" className="icon me-1" style={{ fontSize: "16px" }} />
                    Save order
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="card-body bg-light pt-3 pb-4 px-3 px-md-4 filter-sort-order-page-body">
          {appsLoading || isLoading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status" />
              <p className="text-muted mt-2 mb-0">Loading filters…</p>
            </div>
          ) : !packageName ? (
            <div className="text-center py-5">
              <p className="text-muted mb-0">Select an app from the header to edit filter order.</p>
              <button type="button" className="btn btn-outline-primary mt-3 rounded-3" onClick={goBack}>
                Back to list
              </button>
            </div>
          ) : (
            <>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-3 flex-shrink-0">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={handleMoveAllToOrdered}
                  disabled={unorderedFilters.length === 0}
                >
                  Move all to ordered
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={handleMoveAllToUnordered}
                  disabled={orderedFilters.length === 0}
                >
                  Move all to pool
                </button>
                <span className="text-muted small ms-auto">
                  {orderedFilters.length} ordered · {unorderedFilters.length} in pool
                </span>
              </div>

              {orderedFilters.length === 0 && unorderedFilters.length === 0 ? (
                <div className="text-center py-5">
                  <Icon icon="mdi:image-off" className="text-muted mb-2" style={{ fontSize: "48px" }} />
                  <p className="text-muted mb-0">No filters in this category for the selected app.</p>
                  <button type="button" className="btn btn-outline-primary mt-3 rounded-3" onClick={goBack}>
                    Back to list
                  </button>
                </div>
              ) : (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <div className="filter-sort-order-fill">
                    <div className="filter-sort-ordered-block mb-3">
                      <div className="d-flex align-items-center justify-content-between mb-2 px-1">
                        <h6 className="mb-0 fw-semibold text-primary">Ordered — shown in app (1 = first)</h6>
                      </div>
                      <DroppableZone
                        id="ordered-drop"
                        isEmpty={orderedFilters.length === 0}
                        className="filter-sort-scroll-box p-3 bg-white shadow-sm"
                      >
                        {orderedFilters.length === 0 ? (
                          <p className="text-muted small mb-0 text-center py-4">
                            Drop tiles here from the pool below.
                          </p>
                        ) : (
                          <SortableContext
                            items={orderedFilters.map((f) => f._id)}
                            strategy={rectSortingStrategy}
                          >
                            <div className="filter-sort-grid" style={gridStyle}>
                              {orderedFilters.map((filter, index) => (
                                <SortableFilterTile
                                  key={filter._id}
                                  id={filter._id}
                                  filter={filter}
                                  index={index}
                                  onImageClick={setMediaPreview}
                                />
                              ))}
                            </div>
                          </SortableContext>
                        )}
                      </DroppableZone>
                    </div>

                    <div className="filter-sort-pool-block">
                      <div className="d-flex align-items-center justify-content-between mb-2 px-1 flex-shrink-0">
                        <h6 className="mb-0 fw-semibold text-secondary">Pool — not in sort order</h6>
                      </div>
                      <DroppableZone
                        id="unordered-drop"
                        isEmpty={unorderedFilters.length === 0}
                        className="filter-sort-scroll-box filter-sort-scroll-box--pool p-3 bg-white shadow-sm"
                      >
                        {unorderedFilters.length === 0 ? (
                          <p className="text-muted small mb-0 text-center py-4">
                            Drag tiles here to remove from order.
                          </p>
                        ) : (
                          <SortableContext
                            items={unorderedFilters.map((f) => f._id)}
                            strategy={rectSortingStrategy}
                          >
                            <div className="filter-sort-grid" style={gridStyle}>
                              {unorderedFilters.map((filter, index) => (
                                <SortableFilterTile
                                  key={filter._id}
                                  id={filter._id}
                                  filter={filter}
                                  index={index}
                                  onImageClick={setMediaPreview}
                                  showAddToOrdered
                                  onAddToOrdered={handlePromoteOneToOrdered}
                                />
                              ))}
                            </div>
                          </SortableContext>
                        )}
                      </DroppableZone>
                    </div>
                  </div>
                </DndContext>
              )}
            </>
          )}
        </div>
      </div>

      <Modal show={!!mediaPreview} onHide={() => setMediaPreview(null)} centered size="lg" className="modern-modal">
        <Modal.Header
          closeButton
          className="border-0"
          style={{
            background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(108, 92, 231, 0.1) 100%)",
            padding: "16px 20px",
          }}
        >
          <Modal.Title className="fs-6 fw-semibold text-dark mb-0 d-flex align-items-center gap-2">
            <Icon icon={mediaPreview?.isVideo ? "mdi:movie-open-play" : "mdi:image"} style={{ fontSize: "22px" }} />
            {mediaPreview?.isVideo ? "Video preview" : "Preview"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="text-center bg-light p-3">
          {mediaPreview?.url && (
            <div className="d-inline-block rounded-3 overflow-hidden shadow" style={{ maxWidth: "100%" }}>
              {mediaPreview.isVideo ? (
                <video
                  key={mediaPreview.url}
                  src={mediaPreview.url}
                  controls
                  playsInline
                  className="w-100 h-auto d-block"
                  style={{ maxHeight: "75vh", objectFit: "contain" }}
                />
              ) : (
                <img
                  src={mediaPreview.url}
                  alt=""
                  className="w-100 h-auto d-block"
                  style={{ maxHeight: "75vh", objectFit: "contain" }}
                />
              )}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="border-0 bg-light py-2">
          <button
            type="button"
            onClick={() => setMediaPreview(null)}
            className="btn btn-primary btn-sm rounded-3 px-4"
          >
            Close
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
