"use client";
import { countryCoordinates, getColorForCountry } from "@/lib/const";
import React, { useEffect, useMemo, useRef } from "react";

const RANGE_OPTIONS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7", label: "Last 7 days" },
  { value: "lastN", label: "Last N days…" },
];

const TopCountries = ({
  topCountries,
  meta,
  range,
  days,
  onRangeChange,
  onDaysChange,
  loading = false,
}) => {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const maxUsers = topCountries.length > 0 
    ? Math.max(...topCountries.map((c) => c.userCount || 0))
    : 0;

  const { markers, regionValues, regionColors, countryColorMap } =
    useMemo(() => {
      const markers = [];
      const regionValues = {};
      const regionColors = {};
      const countryColorMap = {};

      topCountries.forEach((country, index) => {
        const coords = countryCoordinates[country.countryCode];
        if (coords) {
          markers.push({
            name: `${country.countryCode} : ${country.userCount}`,
            coords,
          });
        }

        const color = getColorForCountry(country.countryCode, index);
        regionValues[country.countryCode] = country.countryCode;
        regionColors[country.countryCode] = color;
        countryColorMap[country.countryCode] = color;
      });

      return { markers, regionValues, regionColors, countryColorMap };
    }, [topCountries]);

  useEffect(() => {
    // Clean up previous map instance
    if (mapInstanceRef.current) {
      try {
        mapInstanceRef.current.destroy();
      } catch (err) {
        console.warn("Error destroying map:", err);
      }
      mapInstanceRef.current = null;
    }

    // Clear the map container
    if (mapRef.current) {
      mapRef.current.innerHTML = "";
    }

    // Only initialize map if we have countries
    if (topCountries.length === 0 || !mapRef.current) {
      return;
    }

    let isMounted = true;

    Promise.all([
      import("jsvectormap"),
      import("jsvectormap/dist/maps/world.js"),
    ])
      .then(([jsVectorMapModule]) => {
        if (!isMounted || !mapRef.current) return;

        const jsVectorMap = jsVectorMapModule.default;

        const map = new jsVectorMap({
          selector: mapRef.current,
          map: "world",
          backgroundColor: "transparent",
          regionStyle: {
            initial: { fill: "#D1D5DB" },
          },
          markerStyle: {
            initial: {
              r: 5,
              fill: "#fff",
              "fill-opacity": 1,
              stroke: "#000",
              "stroke-width": 1,
              "stroke-opacity": 0.4,
            },
          },
          markers,
          series: {
            regions: [
              {
                attribute: "fill",
                scale: regionColors,
                values: regionValues,
              },
            ],
          },
          zoomOnScroll: false,
          enableZoom: false,
        });

        mapInstanceRef.current = map;
      })
      .catch((err) => console.error("Map loading error:", err));

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.destroy();
        } catch (err) {
          console.warn("Error destroying map on cleanup:", err);
        }
        mapInstanceRef.current = null;
      }
    };
  }, [markers, regionValues, regionColors, topCountries.length]);

  return (
    <div className="col-xl-12">
      <div className="card h-100">
        <div className="card-body">
          <div className="d-flex align-items-center flex-wrap gap-2 justify-content-between mb-20">
            <div>
              <h6 className="mb-1 fw-bold text-lg mb-0">Top Countries</h6>
              {meta?.label && (
                <span className="text-xs text-secondary-light d-block mt-4">
                  {meta.label}
                  {meta.timezone ? ` (${meta.timezone})` : ""}
                </span>
              )}
            </div>
            <div className="d-flex align-items-center flex-wrap gap-2">
              <select
                className="form-select form-select-sm"
                style={{ width: "auto", minWidth: "148px", fontSize: "13px" }}
                value={range || "all"}
                onChange={(e) => onRangeChange(e.target.value)}
                aria-label="Filter top countries by date"
              >
                {RANGE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {(range === "lastN" || range === "lastndays") && (
                <div className="d-flex align-items-center gap-1">
                  <label className="text-xs text-secondary-light mb-0 text-nowrap">N =</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    style={{ width: "72px", fontSize: "13px" }}
                    min={1}
                    max={366}
                    value={days}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      if (!Number.isFinite(v)) return;
                      onDaysChange(Math.min(366, Math.max(1, v)));
                    }}
                    aria-label="Number of days for Top Countries"
                  />
                </div>
              )}
            </div>
          </div>
          <div className="row gy-4 position-relative">
            {loading && (
              <div
                className="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center z-1"
                style={{
                  background: "rgba(255,255,255,0.55)",
                  minHeight: 200,
                  borderRadius: 8,
                }}
              >
                <div className="spinner-border text-primary spinner-border-sm" role="status">
                  <span className="visually-hidden">Loading…</span>
                </div>
              </div>
            )}
            <div className="col-lg-7">
              <div
                ref={mapRef}
                className="h-100 border radius-8"
                style={{ height: 450, minHeight: 450 }}
              ></div>
            </div>
            <div className="col-lg-5">
              <div className="h-100 border p-16 pe-0 radius-8">
                <div className="max-h-400-px overflow-y-auto scroll-sm pe-16">
                  {topCountries.map((country, i) => {
                    const widthPercent =
                      maxUsers > 0
                        ? Math.round((country.userCount / maxUsers) * 100)
                        : 0;
                    const countryCode = country.countryCode.toLowerCase();
                    const flagUrl = `https://flagcdn.com/w80/${countryCode}.png`;
                    const fallbackUrl =
                      "https://upload.wikimedia.org/wikipedia/commons/a/ac/No_image_available.svg";

                    return (
                      <div
                        key={i}
                        className="d-flex align-items-center justify-content-between gap-3 mb-12 pb-2"
                      >
                        <div className="d-flex align-items-center w-100">
                          <div className="w-40-px h-40-px rounded-circle overflow-hidden flex-shrink-0 me-12">
                            <img
                              src={flagUrl}
                              alt={country.countryCode}
                              onError={(e) => (e.target.src = fallbackUrl)}
                              className="w-100 h-100 object-cover"
                            />
                          </div>
                          <div className="flex-grow-1">
                            <h6 className="text-sm mb-0">
                              {country.countryCode}
                            </h6>
                            <span className="text-xs text-secondary-light fw-medium">
                              {country.userCount} Users
                            </span>
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2 w-100">
                          <div className="w-100 max-w-66 ms-auto">
                            <div className="progress progress-sm rounded-pill">
                              <div
                                className="progress-bar rounded-pill"
                                style={{
                                  width: `${widthPercent}%`,
                                  backgroundColor:
                                    countryColorMap[country.countryCode],
                                }}
                              />
                            </div>
                          </div>
                          <span className="text-secondary-light font-xs fw-semibold">
                            {widthPercent}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopCountries;
