"use client";
import React, { useState, useEffect, useMemo } from "react";
import {
  DndContext,
  pointerWithin,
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Icon } from "@iconify/react/dist/iconify.js";
import { Modal } from "react-bootstrap";
import axiosInstance from "@/axiosInstance/axiosInstance";
import toast from "react-hot-toast";
import { useApp } from "@/context/AppContext";

// Sortable Category Item Component
function SortableCategoryItem({ id, category, index, packageName }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: "grab",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="d-flex align-items-center gap-3 p-16 bg-base radius-8 border border-neutral-200 hover-border-primary-600 transition-all"
    >
      <div className="d-flex align-items-center justify-content-center w-40-px h-40-px bg-primary-50 text-primary-600 rounded-circle fw-semibold">
        {index + 1}
      </div>
      <Icon
        icon="mdi:drag-vertical"
        className="icon text-xl text-secondary-light"
      />
      <div className="flex-grow-1">
        <div className="d-flex align-items-center gap-2 mb-2">
          <span className="text-md fw-semibold text-secondary-light">
            {category.name || "N/A"}
          </span>
          {category.isPremium && (
            <Icon icon="mdi:star" className="icon text-warning text-sm" />
          )}
        </div>
        {category.badgeName && (
          <span
            className="badge text-xs px-8 py-2 radius-4 text-white"
            style={{ backgroundColor: category.badgeColor || "#6c757d" }}
          >
            {category.badgeName}
          </span>
        )}
      </div>
      <div className="d-flex align-items-center gap-2">
        <span className={`badge ${getVisibilityForPackage(category, packageName) ? "bg-success" : "bg-secondary"}`}>
          {getVisibilityForPackage(category, packageName) ? "Visible" : "Hidden"}
        </span>
      </div>
    </div>
  );
}

// Sortable Unordered Category Item Component (for bottom section)
function SortableUnorderedItem({ id, category, packageName }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    cursor: "grab",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="d-flex align-items-center gap-3 p-12 bg-base radius-8 border border-neutral-200"
    >
      <div
        className="d-flex align-items-center justify-content-center rounded-circle"
        style={{
          width: "24px",
          height: "24px",
          border: "1px solid rgba(0,0,0,0.1)",
        }}
      >
        <Icon
          icon="mdi:drag-vertical"
          className="icon text-secondary-light"
          style={{ fontSize: "16px" }}
        />
      </div>
      <div className="flex-grow-1">
        <span className="text-md fw-semibold text-secondary-light">
          {category.name || "N/A"}
        </span>
        {category.badgeName && (
          <span
            className="badge text-xs px-8 py-2 radius-4 text-white ms-2"
            style={{ backgroundColor: category.badgeColor || "#6c757d" }}
          >
            {category.badgeName}
          </span>
        )}
      </div>
      {category.isPremium && (
        <span className="badge bg-warning text-dark">Premium</span>
      )}
      <span className={`badge ${getVisibilityForPackage(category, packageName) ? "bg-success" : "bg-secondary"}`}>
        {getVisibilityForPackage(category, packageName) ? "Visible" : "Hidden"}
      </span>
    </div>
  );
}

// Droppable zone for when a section is empty or to accept drops at end
function DroppableZone({ id, children, isEmpty, className }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={className}
      style={{
        minHeight: isEmpty ? 60 : undefined,
        borderRadius: 8,
        transition: "background 0.2s",
        background: isOver ? "rgba(72, 127, 255, 0.08)" : "transparent",
        border: isOver ? "2px dashed var(--bs-primary, #487FFF)" : "2px dashed transparent",
      }}
    >
      {children}
    </div>
  );
}

const categoryBelongsToApp = (category, packageName) =>
  packageName && (category?.packageName || "").trim() === (packageName || "").trim();

const getOrderForPackage = (category, packageName) => {
  if (!category || !packageName || !categoryBelongsToApp(category, packageName)) return null;
  if (typeof category.order === "number") return category.order;
  return null;
};

const getVisibilityForPackage = (category, packageName) => {
  if (!category) return true;
  if (!categoryBelongsToApp(category, packageName)) return true;
  if (typeof category.isEnable === "boolean") return category.isEnable;
  return true;
};

const CategorySortOrder = ({ open, setOpen, onSuccess, categoriesData = [] }) => {
  const { selectedApp } = useApp();
  const packageName = selectedApp?.packageName;

  const [orderedCategories, setOrderedCategories] = useState([]);
  const [unorderedCategories, setUnorderedCategories] = useState([]);
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Compute enriched categories with current order for this package
  const enrichedCategories = useMemo(() => {
    if (!categoriesData || categoriesData.length === 0) return [];
    return categoriesData.map((cat) => ({
      ...cat,
      currentOrder: packageName ? getOrderForPackage(cat, packageName) : null,
    }));
  }, [categoriesData, packageName]);

  // Split into ordered and unordered when modal opens or data changes
  useEffect(() => {
    if (!open) return;

    if (!packageName) {
      // If no app selected, just show everything as unordered (read-only)
      setOrderedCategories([]);
      setUnorderedCategories(enrichedCategories);
      return;
    }

    const ordered = enrichedCategories
      .filter((c) => c.currentOrder !== null && c.currentOrder !== undefined)
      .sort((a, b) => a.currentOrder - b.currentOrder);

    const unordered = enrichedCategories.filter(
      (c) => c.currentOrder === null || c.currentOrder === undefined
    );

    setOrderedCategories(ordered);
    setUnorderedCategories(unordered);
  }, [open, enrichedCategories, packageName]);

  const handleDragEnd = (event) => {
    const ORDERED_DROP_ID = "ordered-drop";
    const UNORDERED_DROP_ID = "unordered-drop";
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;
    if (activeId === overId) return;

    const orderedIndexActive = orderedCategories.findIndex(
      (item) => item._id === activeId
    );
    const orderedIndexOver = orderedCategories.findIndex(
      (item) => item._id === overId
    );
    const unorderedIndexActive = unorderedCategories.findIndex(
      (item) => item._id === activeId
    );
    const unorderedIndexOver = unorderedCategories.findIndex(
      (item) => item._id === overId
    );

    let newOrdered = [...orderedCategories];
    let newUnordered = [...unorderedCategories];

    // Drop on ordered zone (empty section or empty area) -> move to end of ordered
    if (overId === ORDERED_DROP_ID) {
      if (orderedIndexActive !== -1) {
        // Already in ordered, reorder to end
        const [moved] = newOrdered.splice(orderedIndexActive, 1);
        newOrdered.push(moved);
      } else if (unorderedIndexActive !== -1) {
        const [moved] = newUnordered.splice(unorderedIndexActive, 1);
        newOrdered.push(moved);
      }
    }
    // Drop on unordered zone (empty section or empty area) -> move to end of unordered
    else if (overId === UNORDERED_DROP_ID) {
      if (unorderedIndexActive !== -1) {
        const [moved] = newUnordered.splice(unorderedIndexActive, 1);
        newUnordered.push(moved);
      } else if (orderedIndexActive !== -1) {
        const [moved] = newOrdered.splice(orderedIndexActive, 1);
        newUnordered.push(moved);
      }
    }
    // Reorder within ordered list
    else if (orderedIndexActive !== -1 && orderedIndexOver !== -1) {
      newOrdered = arrayMove(newOrdered, orderedIndexActive, orderedIndexOver);
    }
    // Reorder within unordered list
    else if (unorderedIndexActive !== -1 && unorderedIndexOver !== -1) {
      newUnordered = arrayMove(
        newUnordered,
        unorderedIndexActive,
        unorderedIndexOver
      );
    }
    // Move from unordered -> ordered (drop on specific ordered item)
    else if (unorderedIndexActive !== -1 && orderedIndexOver !== -1) {
      const [moved] = newUnordered.splice(unorderedIndexActive, 1);
      newOrdered.splice(orderedIndexOver, 0, moved);
    }
    // Move from ordered -> unordered (drop on specific unordered item)
    else if (orderedIndexActive !== -1 && unorderedIndexOver !== -1) {
      const [moved] = newOrdered.splice(orderedIndexActive, 1);
      newUnordered.splice(unorderedIndexOver, 0, moved);
    }

    setOrderedCategories(newOrdered);
    setUnorderedCategories(newUnordered);
  };

  const handleSave = async () => {
    if (!packageName) {
      toast.error("Please select an app to update sort order.");
      return;
    }

    setSaving(true);
    try {
      // Prepare payload with _id and order per package
      const orderedPayload = orderedCategories.map((category, index) => ({
        _id: category._id,
        order: index + 1, // Order starts from 1
      }));

      const unorderedPayload = unorderedCategories.map((category) => ({
        _id: category._id,
        order: null,
      }));

      const payload = {
        packageName,
        categories: [...orderedPayload, ...unorderedPayload],
      };

      await axiosInstance.post("admin/category/update/categoryOrder", payload);
      toast.success("Category order updated successfully");
      
      setOpen(false);
      if (onSuccess) {
        onSuccess();
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to update category order");
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const handleMoveAllToOrdered = () => {
    if (!packageName || unorderedCategories.length === 0) return;
    setOrderedCategories((prev) => [...prev, ...unorderedCategories]);
    setUnorderedCategories([]);
  };

  const handleMoveAllToUnordered = () => {
    if (!packageName || orderedCategories.length === 0) return;
    setUnorderedCategories((prev) => [...orderedCategories, ...prev]);
    setOrderedCategories([]);
  };

  const handleClose = () => {
    setOpen(false);
    // Reset lists from original data
    if (categoriesData.length > 0) {
      if (!packageName) {
        setOrderedCategories([]);
        setUnorderedCategories(enrichedCategories);
      } else {
        const ordered = enrichedCategories
          .filter((c) => c.currentOrder !== null && c.currentOrder !== undefined)
          .sort((a, b) => a.currentOrder - b.currentOrder);
        const unordered = enrichedCategories.filter(
          (c) => c.currentOrder === null || c.currentOrder === undefined
        );
        setOrderedCategories(ordered);
        setUnorderedCategories(unordered);
      }
    }
  };

  return (
    <Modal
      show={open}
      onHide={handleClose}
      centered
      size="lg"
      aria-labelledby="categorySortOrderModalLabel"
      className="modern-modal"
    >
      <Modal.Header
        closeButton
        className="border-0 pb-0"
        style={{
          background: "linear-gradient(135deg, rgba(72, 127, 255, 0.1) 0%, rgba(108, 92, 231, 0.1) 100%)",
          padding: "24px 28px",
          borderRadius: "16px 16px 0 0",
        }}
      >
        <div className="w-100">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <div className="d-flex align-items-center gap-3">
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 12px rgba(72, 127, 255, 0.3)",
                }}
              >
                <Icon
                  icon="mdi:sort-variant"
                  className="text-white"
                  style={{ fontSize: "24px" }}
                />
              </div>
              <div>
                <h4 className="mb-0 fw-bold" style={{ color: "#2d3748", fontSize: "24px" }}>
                  Edit Category Sort Order
                </h4>
                <p className="mb-0 text-muted" style={{ fontSize: "13px", marginTop: "4px" }}>
                  Drag and drop categories to reorder them
                </p>
              </div>
            </div>
            {/* Sticky Action Buttons */}
            <div className="d-flex align-items-center gap-2" style={{ marginRight: "40px" }}>
              <button
                type="button"
                onClick={handleClose}
                className="btn border-0 rounded-3 px-4 py-2 fw-semibold"
                disabled={saving}
                style={{
                  background: "#ffffff",
                  color: "#6c757d",
                  minWidth: "100px",
                  transition: "all 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  if (!saving) {
                    e.currentTarget.style.background = "#f8f9fa";
                    e.currentTarget.style.transform = "translateY(-2px)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!saving) {
                    e.currentTarget.style.background = "#ffffff";
                    e.currentTarget.style.transform = "translateY(0)";
                  }
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="btn border-0 rounded-3 px-4 py-2 fw-semibold text-white"
                disabled={saving || enrichedCategories.length === 0}
                style={{
                  background:
                    saving || enrichedCategories.length === 0
                      ? "#9ca3af"
                      : "linear-gradient(135deg, #487FFF 0%, #6C5CE7 100%)",
                  minWidth: "120px",
                  transition: "all 0.2s ease",
                  boxShadow:
                    saving || enrichedCategories.length === 0
                      ? "none"
                      : "0 4px 12px rgba(72, 127, 255, 0.3)",
                }}
                onMouseEnter={(e) => {
                  if (!saving && enrichedCategories.length > 0) {
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(72, 127, 255, 0.4)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!saving && enrichedCategories.length > 0) {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(72, 127, 255, 0.3)";
                  }
                }}
              >
                {saving ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                      aria-hidden="true"
                    ></span>
                    Saving...
                  </>
                ) : (
                  <>
                    <Icon icon="lucide:check" className="icon me-2" style={{ fontSize: "18px" }} />
                    Save
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </Modal.Header>
      <Modal.Body 
        className="overlay overlay-block cursor-default bg-light"
        style={{ padding: "28px", maxHeight: "70vh", overflowY: "auto" }}
      >
        <div className="mb-16">
          <p className="text-secondary-light mb-1">
            Drag between sections: drop in <strong>Ordered</strong> to assign order, or in <strong>Unordered</strong> to remove order.
          </p>
          {packageName && (
            <p className="text-muted mb-0" style={{ fontSize: "12px" }}>
              App: <span className="fw-semibold">{packageName}</span>
            </p>
          )}
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            onClick={handleMoveAllToOrdered}
            disabled={!packageName || unorderedCategories.length === 0}
          >
            Move all to ordered
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={handleMoveAllToUnordered}
            disabled={!packageName || orderedCategories.length === 0}
          >
            Move all to unordered
          </button>
        </div>

        {enrichedCategories.length === 0 ? (
          <div className="text-center py-40">
            <div className="d-flex flex-column align-items-center gap-3">
              <div
                style={{
                  width: "80px",
                  height: "80px",
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon icon="mdi:folder-off" className="icon text-muted" style={{ fontSize: "40px" }} />
              </div>
              <p className="text-muted mb-0" style={{ fontSize: "16px" }}>
                No categories found
              </p>
            </div>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={pointerWithin}
            onDragEnd={handleDragEnd}
          >
            {/* Ordered categories */}
            <div
              className="mb-3 pb-3 border-bottom"
              style={{ borderColor: "rgba(0,0,0,0.06)" }}
            >
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h6 className="mb-0 fw-semibold text-primary-light">
                  Ordered Categories
                </h6>
                <span className="text-muted small">
                  {orderedCategories.length} ordered
                </span>
              </div>

              <DroppableZone
                id="ordered-drop"
                isEmpty={orderedCategories.length === 0}
                className="p-3"
              >
                {orderedCategories.length === 0 ? (
                  <p className="text-muted small mb-0 text-center py-3">
                    Drag categories here to order them. Drop below to add.
                  </p>
                ) : (
                  <SortableContext
                    items={orderedCategories.map((cat) => cat._id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="d-flex flex-column gap-2">
                      {orderedCategories.map((category, index) => (
                        <SortableCategoryItem
                          key={category._id}
                          id={category._id}
                          category={category}
                          index={index}
                          packageName={packageName}
                        />
                      ))}
                    </div>
                  </SortableContext>
                )}
              </DroppableZone>
            </div>

            {/* Unordered categories */}
            <div className="mt-3">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h6 className="mb-0 fw-semibold text-primary-light">
                  Unordered Categories
                </h6>
                <span className="text-muted small">
                  {unorderedCategories.length} unordered
                </span>
              </div>

              <DroppableZone
                id="unordered-drop"
                isEmpty={unorderedCategories.length === 0}
                className="p-3"
              >
                {unorderedCategories.length === 0 ? (
                  <p className="text-muted small mb-0 text-center py-3">
                    Drag here to remove from order.
                  </p>
                ) : (
                  <SortableContext
                    items={unorderedCategories.map((cat) => cat._id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="d-flex flex-column gap-2">
                      {unorderedCategories.map((category) => (
                        <SortableUnorderedItem
                          key={category._id}
                          id={category._id}
                          category={category}
                          packageName={packageName}
                        />
                      ))}
                    </div>
                  </SortableContext>
                )}
              </DroppableZone>
            </div>
          </DndContext>
        )}
      </Modal.Body>
    </Modal>
  );
};

export default CategorySortOrder;

