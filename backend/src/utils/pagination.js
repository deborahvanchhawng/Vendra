const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;

/**
 * Reads `?page=` and `?limit=` from a query string and returns safe bounds.
 * Every list endpoint is paginated so one request can never pull the whole
 * collection into memory.
 */
export function readPagination(query = {}) {
  const rawLimit = Number(query.limit);
  const rawPage = Number(query.page);

  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(MAX_LIMIT, Math.floor(rawLimit))
      : DEFAULT_LIMIT;

  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;

  return { limit, page, skip: (page - 1) * limit };
}
