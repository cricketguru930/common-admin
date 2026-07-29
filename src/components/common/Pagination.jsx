import { DOTS, usePagination } from "@/hook/usePagination";
import { Icon } from "@iconify/react";
import React from "react";

const Pagination = (props) => {
  const {
    onPageChange,
    totalCount,
    siblingCount = 1,
    currentPage,
    pageSize,
  } = props;

  const paginationRange = usePagination({
    currentPage,
    totalCount,
    siblingCount,
    pageSize,
  });

  if (currentPage === 0 || paginationRange.length < 2) {
    return null;
  }

  const onNext = () => {
    onPageChange(currentPage + 1);
  };

  const onPrevious = () => {
    onPageChange(currentPage - 1);
  };

  let lastPage = paginationRange[paginationRange.length - 1];

  return (
    <>
      <div className="pagination-container d-flex align-items-center justify-content-end flex-wrap gap-2">
        <ul className="pagination d-flex flex-wrap align-items-center gap-2 justify-content-center">
          <li className="page-item">
            <button
              className="page-link bg-neutral-200 text-secondary-light fw-semibold radius-8 border-0 d-flex align-items-center justify-content-center h-32-px  text-md"
              disabled={currentPage === 1}
              onClick={onPrevious}
            >
              <Icon icon="ep:d-arrow-left" className="" />
            </button>
          </li>

          {paginationRange.map((pageNumber, index) => {
            if (pageNumber === DOTS) {
              return <li key={index}>&#8230;</li>;
            }

            return (
              <li key={index} className="page-item">
                <button
                  className={`${
                    pageNumber === currentPage
                      ? "bg-primary-600 text-white"
                      : "bg-neutral-200 text-secondary-light"
                  } page-link fw-semibold radius-8 border-0 d-flex align-items-center justify-content-center h-32-px w-32-px`}
                  onClick={() => onPageChange(pageNumber)}
                >
                  {pageNumber}
                </button>
              </li>
            );
          })}

          <li className="page-item">
            <button
              className="page-link bg-neutral-200 text-secondary-light fw-semibold radius-8 border-0 d-flex align-items-center justify-content-center h-32-px text-md"
              disabled={currentPage === lastPage}
              onClick={onNext}
            >
              <Icon icon="ep:d-arrow-right" className="" />
            </button>
          </li>
        </ul>
      </div>
    </>
  );
};

export default Pagination;
