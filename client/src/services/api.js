
// import axios from "axios";

// const api = axios.create({
//   baseURL: "http://localhost:5000/api",
//   headers: {
//     "Content-Type": "application/json",
//   },
// });

// // Automatically attach JWT to protected API requests.
// api.interceptors.request.use(
//   (config) => {
//     const token = localStorage.getItem("krikbuzz_token");

//     if (token) {
//       config.headers.Authorization = `Bearer ${token}`;
//     }

//     return config;
//   },
//   (error) => Promise.reject(error)
// );

// // Handle expired or invalid authentication.
// // Handle expired or invalid authentication.
// api.interceptors.response.use(
//   (response) => response,
//   (error) => {
//     if (error.response?.status === 401) {
//       window.dispatchEvent(
//         new Event("krikbuzz:unauthorized")
//       );
//     }

//     return Promise.reject(error);
//   }
// );

// export default api;

// import axios from "axios";
// import { API_URL } from "./config";

// const api = axios.create({
//   baseURL: `${API_URL}/api`,
//   headers: {
//     "Content-Type": "application/json",
//   },
// });

// // Automatically attach JWT to protected API requests.
// api.interceptors.request.use(
//   (config) => {
//     const token = localStorage.getItem("krikbuzz_token");

//     if (token) {
//       config.headers.Authorization = `Bearer ${token}`;
//     }

//     return config;
//   },
//   (error) => Promise.reject(error)
// );

// // Handle expired or invalid authentication.
// // Handle expired or invalid authentication.
// api.interceptors.response.use(
//   (response) => response,
//   (error) => {
//     if (error.response?.status === 401) {
//       window.dispatchEvent(
//         new Event("krikbuzz:unauthorized")
//       );
//     }

//     return Promise.reject(error);
//   }
// );

// export default api;

import axios from "axios";
import { API_URL } from "./config";

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

// Automatically attach JWT to protected API requests.
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("krikbuzz_token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Handle expired or invalid authentication.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      window.dispatchEvent(
        new Event("krikbuzz:unauthorized")
      );
    }

    return Promise.reject(error);
  }
);

export default api;