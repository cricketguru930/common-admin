import axiosInstance from '@/axiosInstance/axiosInstance'
import useSWR from 'swr'

const fetchGenMedia = async ([_, page, limit, sort, debouncedSearch, filterData]) => {
  const body = {
    page,
    limit,
    ...(sort && { sort }),
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(filterData && { ...filterData }),
  }
  const response = await axiosInstance.post('admin/getAllGenMedia', body)
  return response?.data?.data
}

const useGenMediaList = (page, limit, sort, search, filterData) => {
  const key = ['genMedia', page, limit, sort, search, filterData]
  return useSWR(key, fetchGenMedia, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 60 * 60 * 1000, // 1 hour in ms
  })
}

export default useGenMediaList

