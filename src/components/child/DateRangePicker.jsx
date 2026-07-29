"use client";

import { useEffect, useRef } from "react";
import "daterangepicker/daterangepicker.css";
import moment from "moment";
import { Icon } from "@iconify/react";
import { validateDateRange } from "@/lib/validateDateRange";

const DateRangePicker = ({ date, setDate }) => {
  const inputRef = useRef(null);

  useEffect(() => {
    const loadDateRangePicker = async () => {
      const $ = (await import("jquery")).default;
      await import("daterangepicker");

      $(inputRef.current).daterangepicker(
        {
          opens: "right",
          startDate: moment().startOf("month"),
          endDate: moment().endOf("month"),
        },
        function (start, end) {
          const formattedStart = start.format("YYYY-MM-DD");
          const formattedEnd = end.format("YYYY-MM-DD");
          setDate({
            startDate: formattedStart,
            endDate: formattedEnd,
          });
          $(inputRef.current).val(`${formattedStart} - ${formattedEnd}`);
        }
      );
    };

    loadDateRangePicker();
  }, [setDate, date]);

  const clearDate = async () => {
    const $ = (await import("jquery")).default;
    $(inputRef.current).val("");
    setDate({ startDate: "", endDate: "" });
  };

  return (
    <>
      <div className="row gy-3 align-items-center">
        <label htmlFor="dateRangeInput" className="form-label mb-0 col-sm-3">
          Select Date
        </label>
        <div className="col-sm-9">
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              id="dateRangeInput"
              ref={inputRef}
              type="text"
              placeholder="Select date range"
              className="form-control"
              value={date ? `${date.startDate} - ${date.endDate}` : ""}
              onChange={(e) => setDate(e.target.value)}
            />

            {validateDateRange(date) && (
              <div onClick={clearDate} className="text-center line-height-1">
                <button
                  type="button"
                  className="text-lg text-danger-main remove-btn"
                >
                  <Icon icon="radix-icons:cross-2" className="icon" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default DateRangePicker;
