import api from './axios'

/** Fetch every DRF result page; no global PAGE_SIZE change or special backend flag. */
async function allGeoPages(path: string, params: Record<string, string | number> = {}) {
  const rows: any[] = []
  let next: string | null = path
  let first = true
  const visited = new Set<string>()
  while (next) {
    if (visited.has(next)) throw new Error('Geography API returned a repeated next page')
    visited.add(next)
    const response: { data: any } = await api.get(next, first ? { params } : undefined)
    const payload = response.data
    if (Array.isArray(payload)) {
      rows.push(...payload)
      break
    }
    if (!payload || !Array.isArray(payload.results)) {
      throw new Error('Unexpected Geography API response')
    }
    rows.push(...payload.results)
    // DRF returns an absolute or relative `next` URL; axios supports both.
    next = payload.next || null
    first = false
  }
  return { data: rows }
}

/** Village picker only: keep every DRF page on the configured API proxy.
 * The server can return an absolute next link to its own upstream origin.
 * Only reuse the page number, never that origin or a changed taluk filter.
 */
async function allVillagePages(talukId: number) {
  const path = '/geo/villages/'
  const rows: any[] = []
  const seenPages = new Set<number>()
  const fresh = Date.now()
  let page = 1
  while (true) {
    if (seenPages.has(page)) throw new Error('Village API returned a repeated next page')
    seenPages.add(page)
    const { data } = await api.get(path, { params: { taluk: talukId, page, _fresh: fresh } })
    if (Array.isArray(data)) {
      rows.push(...data)
      break
    }
    if (!data || !Array.isArray(data.results)) throw new Error('Unexpected Village API response')
    rows.push(...data.results)
    if (!data.next) break
    if (typeof data.next !== 'string') throw new Error('Invalid Village API next page')
    const next = new URL(data.next, 'https://pagination.invalid/api/geo/villages/')
    if (!['/api/geo/villages/', '/geo/villages/'].includes(next.pathname)) {
      throw new Error('Unexpected Village API next path')
    }
    const nextPage = Number(next.searchParams.get('page'))
    if (!Number.isSafeInteger(nextPage) || nextPage <= page) throw new Error('Invalid Village API next page')
    page = nextPage
  }
  return { data: rows }
}

export const geoApi = {
  // Beneficiary selector only: follow every page, retaining existing DRF pagination.
  getEveryDivision: () => allGeoPages('/geo/revenue-divisions/'),
  getEveryTaluk: () => allGeoPages('/geo/taluks/'),
  getEveryDistrict: () => allGeoPages('/geo/districts/'),
  getAllCountries: () => allGeoPages('/geo/countries/'),
  getAllStates: () => allGeoPages('/geo/states/'),
  getAllDistricts: (stateId: number) => allGeoPages('/geo/districts/', { state: stateId }),
  getAllRevenueDivisions: (districtId: number) => allGeoPages('/geo/revenue-divisions/', { district: districtId }),
  getAllTaluks: (divisionId: number) => allGeoPages('/geo/taluks/', { revenue_division: divisionId }),
  getAllVillages: (talukId: number) => allVillagePages(talukId),
  getAllAreasByVillage: (villageId: number) => allGeoPages('/geo/areas/', { village: villageId }),
  resolveBeneficiaryArea: (village: number, name: string) => api.post('/geo/areas/resolve-beneficiary/', { village, name }),
  getAreaById: (id: number) => api.get(`/geo/areas/${id}/`),
  getDistrictById: (id: number) => api.get(`/geo/districts/${id}/`),
  // Countries
  getCountries: () => api.get('/geo/countries/'),
  createCountry: (data: object) => api.post('/geo/countries/', data),
  updateCountry: (id: number, data: object) => api.patch(`/geo/countries/${id}/`, data),
  deleteCountry: (id: number) => api.delete(`/geo/countries/${id}/`),

  // States
  getStates: (countryId?: number) =>
    api.get('/geo/states/', { params: countryId ? { country: countryId } : {} }),
  createState: (data: object) => api.post('/geo/states/', data),
  updateState: (id: number, data: object) => api.patch(`/geo/states/${id}/`, data),
  deleteState: (id: number) => api.delete(`/geo/states/${id}/`),

  // Districts
  getDistricts: (stateId?: number) =>
    api.get('/geo/districts/', { params: stateId ? { state: stateId } : {} }),
  createDistrict: (data: object) => api.post('/geo/districts/', data),
  updateDistrict: (id: number, data: object) => api.patch(`/geo/districts/${id}/`, data),
  deleteDistrict: (id: number) => api.delete(`/geo/districts/${id}/`),

  // Cricket zones (North / South / East / West) - each district belongs to exactly one.
  getCricketZones: () => api.get('/geo/cricket-zones/'),
  createCricketZone: (data: object) => api.post('/geo/cricket-zones/', data),
  updateCricketZone: (id: number, data: object) => api.patch(`/geo/cricket-zones/${id}/`, data),
  deleteCricketZone: (id: number) => api.delete(`/geo/cricket-zones/${id}/`),

  getRevenueDivisions: (params?: Record<string, string | number> | number) =>
    api.get('/geo/revenue-divisions/', { params: typeof params === 'number' ? { district: params } : params }),
  getTaluks: (params?: Record<string, string | number> | number) =>
    api.get('/geo/taluks/', { params: typeof params === 'number' ? { revenue_division: params } : params }),
  getVillages: (params?: Record<string, string | number> | number) =>
    api.get('/geo/villages/', { params: typeof params === 'number' ? { taluk: params } : params }),
  // Areas
  createRevenueDivision: (data: object) => api.post('/geo/revenue-divisions/', data),
  updateRevenueDivision: (id: number, data: object) => api.patch(`/geo/revenue-divisions/${id}/`, data),
  deleteRevenueDivision: (id: number) => api.delete(`/geo/revenue-divisions/${id}/`),
  createTaluk: (data: object) => api.post('/geo/taluks/', data),
  updateTaluk: (id: number, data: object) => api.patch(`/geo/taluks/${id}/`, data),
  deleteTaluk: (id: number) => api.delete(`/geo/taluks/${id}/`),
  createVillage: (data: object) => api.post('/geo/villages/', data),
  updateVillage: (id: number, data: object) => api.patch(`/geo/villages/${id}/`, data),
  deleteVillage: (id: number) => api.delete(`/geo/villages/${id}/`),
  getAreas: (params?: Record<string, string | number>) =>
    api.get('/geo/areas/', { params }),
  createArea: (data: object) => api.post('/geo/areas/', data),
  updateArea: (id: number, data: object) => api.patch(`/geo/areas/${id}/`, data),
  deleteArea: (id: number) => api.delete(`/geo/areas/${id}/`),
}
