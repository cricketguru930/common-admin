export const validateDateRange = (obj) => {
  if (!obj.startDate || !obj.endDate) {
    return false;
  }

  const isValidDate = (dateStr) => !isNaN(Date.parse(dateStr));

  if (!isValidDate(obj.startDate) || !isValidDate(obj.endDate)) {
    return false;
  }

  return true;
};
