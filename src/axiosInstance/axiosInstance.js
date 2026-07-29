import axios from 'axios';

// Set baseURL from environment variable
const baseURL = process.env.NEXT_PUBLIC_BASE_API_URL || '';

// Create an instance
const axiosInstance = axios.create({
  baseURL: baseURL,
  timeout: 10000, // optional timeout
});

// Request interceptor
axiosInstance.interceptors.request.use(
  (config) => {
    // Add Authorization header if token exists
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers['authorization'] = `${token}`;
    }

    // You can also log or modify config here
    return config;
  },
  (error) => {
    // Handle request error
    return Promise.reject(error);
  }
);

// Response interceptor
axiosInstance.interceptors.response.use(
  (response) => {
    // Any status code in the 2xx range
    return response;
  },
  (error) => {
    // Handle global errors
    if (error.response) {
      if (error.response.status === 401) {
        // Handle unauthorized access - token expired or invalid
        console.warn('Unauthorized. Token expired or invalid. Redirecting to login...');
        
        // Clear authentication data
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        
        // Redirect to login page
        // Check if we're in browser environment
        if (typeof window !== 'undefined') {
          // Prevent redirect if already on login page to avoid infinite loop
          if (window.location.pathname !== '/sign-in') {
            window.location.href = '/sign-in';
          }
        }
      } else if (error.response.status === 500) {
        console.error('Server error. Please try again later.');
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
